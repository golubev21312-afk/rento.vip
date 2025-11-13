// Пакет migrations встраивает SQL файлы миграций в бинарник через go:embed.
// Это позволяет запускать миграции без внешних файлов (например, при auto-migrate на старте).
package migrations

import "embed"

//go:embed *.sql
var FS embed.FS
