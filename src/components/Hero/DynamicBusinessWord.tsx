import React, { useState, useEffect } from 'react'

const businessTypes = [
  { article: 'sua', name: 'barbearia' },
  { article: 'sua', name: 'esmalteria' },
  { article: 'seu', name: 'salão de beleza' },
  { article: 'seu', name: 'studio' }
]

export const DynamicBusinessWord: React.FC = () => {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [displayText, setDisplayText] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)
  const [showCursor, setShowCursor] = useState(true)

  useEffect(() => {
    const currentBusiness = businessTypes[currentIndex]
    const fullText = `${currentBusiness.article} ${currentBusiness.name}`
    const typingSpeed = isDeleting ? 30 : 80
    const pauseBeforeDelete = 2000
    const pauseBeforeType = 500

    let timeout: NodeJS.Timeout

    if (!isDeleting && displayText === fullText) {
      timeout = setTimeout(() => setIsDeleting(true), pauseBeforeDelete)
    } else if (isDeleting && displayText === '') {
      setIsDeleting(false)
      setCurrentIndex((prev) => (prev + 1) % businessTypes.length)
      timeout = setTimeout(() => {}, pauseBeforeType)
    } else {
      timeout = setTimeout(() => {
        if (isDeleting) {
          setDisplayText(fullText.substring(0, displayText.length - 1))
        } else {
          setDisplayText(fullText.substring(0, displayText.length + 1))
        }
      }, typingSpeed)
    }

    return () => clearTimeout(timeout)
  }, [displayText, isDeleting, currentIndex])

  useEffect(() => {
    const cursorInterval = setInterval(() => {
      setShowCursor((prev) => !prev)
    }, 530)

    return () => clearInterval(cursorInterval)
  }, [])

  return (
    <span
      className="inline-flex items-center justify-center sm:justify-start align-middle w-full sm:w-auto"
      style={{
        minWidth: '200px',
        maxWidth: '100%',
        minHeight: '1.5em',
        verticalAlign: 'middle',
        overflow: 'visible'
      }}
      aria-live="polite"
      aria-atomic="true"
    >
      <span
        className="bg-gradient-to-r from-blue-600 to-green-600 bg-clip-text text-transparent font-bold whitespace-nowrap text-center sm:text-left"
        style={{
          display: 'inline-block',
          lineHeight: '1.5em'
        }}
      >
        {displayText}
        <span
          className="text-blue-600"
          style={{
            opacity: showCursor ? 1 : 0,
            transition: 'opacity 0.1s',
            marginLeft: '1px'
          }}
        >
          |
        </span>
      </span>
      <span className="sr-only">
        Rotação automática entre tipos de negócio: sua barbearia, sua esmalteria, seu salão de beleza, seu studio
      </span>
    </span>
  )
}
