import React, { useRef, useState, useEffect, useCallback } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

interface ScrollableTableContainerProps {
  children: React.ReactNode
  className?: string
  scrollStep?: number
}

export const ScrollableTableContainer: React.FC<ScrollableTableContainerProps> = ({
  children,
  className = '',
  scrollStep = 400
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)
  const [hasOverflow, setHasOverflow] = useState(false)

  const checkScrollPosition = useCallback(() => {
    const container = scrollContainerRef.current
    if (!container) return

    const { scrollLeft, scrollWidth, clientWidth } = container

    const hasHorizontalOverflow = scrollWidth > clientWidth
    setHasOverflow(hasHorizontalOverflow)

    if (hasHorizontalOverflow) {
      setCanScrollLeft(scrollLeft > 0)
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 1)
    } else {
      setCanScrollLeft(false)
      setCanScrollRight(false)
    }
  }, [])

  const scrollLeft = () => {
    const container = scrollContainerRef.current
    if (!container) return

    container.scrollTo({
      left: container.scrollLeft - scrollStep,
      behavior: 'smooth'
    })
  }

  const scrollRight = () => {
    const container = scrollContainerRef.current
    if (!container) return

    container.scrollTo({
      left: container.scrollLeft + scrollStep,
      behavior: 'smooth'
    })
  }

  useEffect(() => {
    const container = scrollContainerRef.current
    if (!container) return

    checkScrollPosition()

    const handleScroll = () => {
      checkScrollPosition()
    }

    container.addEventListener('scroll', handleScroll)

    const resizeObserver = new ResizeObserver(() => {
      checkScrollPosition()
    })

    resizeObserver.observe(container)

    const mutationObserver = new MutationObserver(() => {
      checkScrollPosition()
    })

    mutationObserver.observe(container, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true
    })

    return () => {
      container.removeEventListener('scroll', handleScroll)
      resizeObserver.disconnect()
      mutationObserver.disconnect()
    }
  }, [checkScrollPosition])

  // Remover overflow-* da className do wrapper e reservar para o inner div
  const classNameWithoutOverflow = className.replace(/overflow-[xy]-\w+/g, '').trim()

  return (
    <div className={`relative ${classNameWithoutOverflow} flex flex-col min-h-0`}>
      {hasOverflow && canScrollLeft && (
        <>
          <div
            className="absolute left-0 top-0 bottom-0 w-20 pointer-events-none z-10"
            style={{
              background: 'linear-gradient(to right, rgba(255,255,255,0.95), transparent)'
            }}
          />
          <button
            onClick={scrollLeft}
            className="absolute left-2 top-1/2 -translate-y-1/2 z-20 bg-white hover:bg-gray-100 text-gray-700 rounded-full p-2 shadow-lg border border-gray-200 transition-all hover:scale-110 focus:outline-none focus:ring-2 focus:ring-blue-500"
            aria-label="Rolar tabela para a esquerda"
            title="Rolar para a esquerda"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        </>
      )}

      {hasOverflow && canScrollRight && (
        <>
          <div
            className="absolute right-0 top-0 bottom-0 w-20 pointer-events-none z-10"
            style={{
              background: 'linear-gradient(to left, rgba(255,255,255,0.95), transparent)'
            }}
          />
          <button
            onClick={scrollRight}
            className="absolute right-2 top-1/2 -translate-y-1/2 z-20 bg-white hover:bg-gray-100 text-gray-700 rounded-full p-2 shadow-lg border border-gray-200 transition-all hover:scale-110 focus:outline-none focus:ring-2 focus:ring-blue-500"
            aria-label="Rolar tabela para a direita"
            title="Rolar para a direita"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </>
      )}

      <div
        ref={scrollContainerRef}
        className="overflow-x-auto overflow-y-auto flex-1 min-h-0"
        style={{ scrollbarWidth: 'thin' }}
      >
        {children}
      </div>
    </div>
  )
}
