package imaging

import (
	"fmt"
	"io"
	"os"
	"path/filepath"

	"github.com/bbrks/go-blurhash"
	"github.com/disintegration/imaging"
	"github.com/google/uuid"
)

// ProcessedPhoto — результат обработки загружённого фото.
type ProcessedPhoto struct {
	URL          string // /uploads/photos/<propertyID>/uuid.jpg
	ThumbnailURL string // /uploads/photos/<propertyID>/uuid_thumb.jpg
	WebpURL      string // пустая строка — WebP добавляется в Фазе 04 через cwebp
	Blurhash     string // строка blurhash для placeholder
}

// CheckMagicBytes проверяет, что файл является JPEG, PNG или WebP по magic bytes.
// Читает первые 12 байт из r (r не перематывается — вызывающий должен сделать Seek(0,0) сам).
func CheckMagicBytes(r io.Reader) bool {
	magic := make([]byte, 12)
	if _, err := r.Read(magic); err != nil {
		return false
	}
	return isAllowedMagic(magic)
}

// ProcessPhoto читает изображение из src, ресайзит, генерирует blurhash и сохраняет файлы.
// storagePath — корневая директория хранилища (cfg.Storage.Path).
// propertyID — UUID объекта, используется как поддиректория.
func ProcessPhoto(src io.ReadSeeker, storagePath, propertyID string) (ProcessedPhoto, error) {
	// Перематываем в начало (magic bytes уже прочитаны выше)
	if _, err := src.Seek(0, io.SeekStart); err != nil {
		return ProcessedPhoto{}, fmt.Errorf("imaging: seek: %w", err)
	}

	// Декодируем изображение
	img, err := imaging.Decode(src, imaging.AutoOrientation(true))
	if err != nil {
		return ProcessedPhoto{}, fmt.Errorf("imaging: decode: %w", err)
	}

	// Генерируем уникальные имена файлов
	id := uuid.New().String()
	dir := filepath.Join(storagePath, "photos", propertyID)
	if err := os.MkdirAll(dir, 0755); err != nil {
		return ProcessedPhoto{}, fmt.Errorf("imaging: mkdir: %w", err)
	}

	// Ресайз до 1920px по ширине (сохраняем пропорции), JPEG q=85
	main := imaging.Fit(img, 1920, 4096, imaging.Lanczos)
	mainFile := filepath.Join(dir, id+".jpg")
	if err := imaging.Save(main, mainFile, imaging.JPEGQuality(85)); err != nil {
		return ProcessedPhoto{}, fmt.Errorf("imaging: save main: %w", err)
	}

	// Миниатюра: 400px по ширине, JPEG q=80
	thumb := imaging.Fit(img, 400, 4096, imaging.Lanczos)
	thumbFile := filepath.Join(dir, id+"_thumb.jpg")
	if err := imaging.Save(thumb, thumbFile, imaging.JPEGQuality(80)); err != nil {
		return ProcessedPhoto{}, fmt.Errorf("imaging: save thumb: %w", err)
	}

	// Blurhash: 5×4 компонента, небольшое изображение для скорости
	small := imaging.Fit(img, 64, 64, imaging.Box)
	hash, err := blurhash.Encode(5, 4, small)
	if err != nil {
		// Blurhash некритичен — возвращаем пустую строку
		hash = ""
	}

	return ProcessedPhoto{
		URL:          fmt.Sprintf("/uploads/photos/%s/%s.jpg", propertyID, id),
		ThumbnailURL: fmt.Sprintf("/uploads/photos/%s/%s_thumb.jpg", propertyID, id),
		WebpURL:      "", // добавить в Фазе 04 через cwebp binary
		Blurhash:     hash,
	}, nil
}

// isAllowedMagic проверяет magic bytes для JPEG, PNG и WebP.
func isAllowedMagic(b []byte) bool {
	if len(b) < 4 {
		return false
	}
	// JPEG: FF D8 FF
	if b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF {
		return true
	}
	// PNG: 89 50 4E 47
	if b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47 {
		return true
	}
	// WebP: RIFF????WEBP
	if len(b) >= 12 && b[0] == 0x52 && b[1] == 0x49 && b[2] == 0x46 && b[3] == 0x46 &&
		b[8] == 0x57 && b[9] == 0x45 && b[10] == 0x42 && b[11] == 0x50 {
		return true
	}
	return false
}
