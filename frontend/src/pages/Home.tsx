// Home — лендинг-страница: HeroSlider + CitiesRow + HowItWorks + PropertyGrid + Reviews + About

import PageLayout from '@/components/layout/PageLayout'
import HeroSlider from '@/components/home/HeroSlider'
import CitiesRow from '@/components/home/CitiesRow'
import HowItWorks from '@/components/home/HowItWorks'
import PropertyGrid from '@/components/home/PropertyGrid'
import ReviewsSection from '@/components/home/ReviewsSection'
import AboutSection from '@/components/home/AboutSection'

export default function Home() {
  return (
    <PageLayout fullBleed showFooter>
      {/* 1. Hero — полноэкранный слайдер с поиском */}
      <HeroSlider />

      {/* 2. Города — горизонтальный скролл */}
      <CitiesRow />

      {/* 3. Как это работает — тёмная секция */}
      <HowItWorks />

      {/* 4. Каталог объектов — masonry grid */}
      <PropertyGrid />

      {/* 5. Отзывы */}
      <ReviewsSection />

      {/* 6. О нас + цифры — тёмная секция */}
      <AboutSection />
    </PageLayout>
  )
}
