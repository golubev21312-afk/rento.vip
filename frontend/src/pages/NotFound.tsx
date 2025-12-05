import { motion } from 'framer-motion'
import { pageVariants } from '@/animations/variants'
export default function NotFound() {
  return (
    <motion.main
      id="main-content"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <div className="container" style={{ padding: '80px 24px' }}>
        <h1>NotFound</h1>
        <p>Страница разрабатывается в следующих фазах...</p>
      </div>
    </motion.main>
  )
}
