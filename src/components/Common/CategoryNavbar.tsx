import React, { useRef, useEffect } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

interface Category {
  slug: string
  name: string
  count: number
}

interface CategoryNavbarProps {
  categories: Category[]
  activeCategorySlug: string
  onCategoryClick: (slug: string) => void
  className?: string
}

export const CategoryNavbar: React.FC<CategoryNavbarProps> = ({
  categories,
  activeCategorySlug,
  onCategoryClick,
  className = ''
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const [showLeftArrow, setShowLeftArrow] = React.useState(false)
  const [showRightArrow, setShowRightArrow] = React.useState(false)

  // Check scroll position to show/hide arrows
  const checkScrollPosition = () => {
    const container = scrollContainerRef.current
    if (!container) return

    const { scrollLeft, scrollWidth, clientWidth } = container
    setShowLeftArrow(scrollLeft > 0)
    setShowRightArrow(scrollLeft < scrollWidth - clientWidth - 1)
  }

  // Scroll to active category when it changes
  useEffect(() => {
    const container = scrollContainerRef.current
    if (!container || !activeCategorySlug) return

    const activeButton = container.querySelector(`[data-category="${activeCategorySlug}"]`) as HTMLElement
    if (!activeButton) return

    const containerRect = container.getBoundingClientRect()
    const buttonRect = activeButton.getBoundingClientRect()
    
    // Check if button is fully visible
    const isVisible = 
      buttonRect.left >= containerRect.left && 
      buttonRect.right <= containerRect.right

    if (!isVisible) {
      // Scroll to center the active button
      const scrollLeft = activeButton.offsetLeft - (container.clientWidth / 2) + (activeButton.clientWidth / 2)
      container.scrollTo({
        left: Math.max(0, scrollLeft),
        behavior: 'smooth'
      })
    }
  }, [activeCategorySlug])

  useEffect(() => {
    const container = scrollContainerRef.current
    if (!container) return

    checkScrollPosition()
    container.addEventListener('scroll', checkScrollPosition)
    
    // Check on resize as well
    const handleResize = () => checkScrollPosition()
    window.addEventListener('resize', handleResize)

    return () => {
      container.removeEventListener('scroll', checkScrollPosition)
      window.removeEventListener('resize', handleResize)
    }
  }, [categories])

  const scrollLeft = () => {
    const container = scrollContainerRef.current
    if (!container) return
    
    container.scrollBy({
      left: -200,
      behavior: 'smooth'
    })
  }

  const scrollRight = () => {
    const container = scrollContainerRef.current
    if (!container) return
    
    container.scrollBy({
      left: 200,
      behavior: 'smooth'
    })
  }

  if (categories.length === 0) return null

  return (
    <div className={`bg-white border-b border-gray-200 sticky top-0 z-30 ${className}`}>
      <div className="relative">
        {/* Left scroll arrow */}
        {showLeftArrow && (
          <button
            onClick={scrollLeft}
            className="absolute left-0 top-0 bottom-0 z-10 bg-white bg-opacity-90 hover:bg-opacity-100 px-2 flex items-center justify-center shadow-sm border-r border-gray-200 transition-colors"
            aria-label="Rolar categorias para a esquerda"
          >
            <ChevronLeft className="h-4 w-4 text-gray-600" />
          </button>
        )}

        {/* Categories container */}
        <div
          ref={scrollContainerRef}
          className="flex overflow-x-auto no-scrollbar px-4 py-3"
          style={{ 
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
            paddingLeft: showLeftArrow ? '3rem' : '1rem',
            paddingRight: showRightArrow ? '3rem' : '1rem'
          }}
        >
          {categories.map((category) => (
            <button
              key={category.slug}
              data-category={category.slug}
              onClick={() => onCategoryClick(category.slug)}
              className={`
                flex-shrink-0 px-4 py-2 mx-1 text-sm font-medium rounded-full transition-all duration-200
                ${activeCategorySlug === category.slug
                  ? 'bg-purple-100 text-purple-700 shadow-sm border border-purple-200'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }
              `}
            >
              <span>{category.name}</span>
              {category.count > 0 && (
                <span className={`ml-2 px-2 py-0.5 text-xs rounded-full ${
                  activeCategorySlug === category.slug
                    ? 'bg-purple-200 text-purple-800'
                    : 'bg-gray-200 text-gray-600'
                }`}>
                  {category.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Right scroll arrow */}
        {showRightArrow && (
          <button
            onClick={scrollRight}
            className="absolute right-0 top-0 bottom-0 z-10 bg-white bg-opacity-90 hover:bg-opacity-100 px-2 flex items-center justify-center shadow-sm border-l border-gray-200 transition-colors"
            aria-label="Rolar categorias para a direita"
          >
            <ChevronRight className="h-4 w-4 text-gray-600" />
          </button>
        )}
      </div>
    </div>
  )
}