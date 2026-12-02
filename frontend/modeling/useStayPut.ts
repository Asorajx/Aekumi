import { useEffect } from 'react'
import { useReactFlow } from '@xyflow/react'


/* =========================
   Staying put
   ========================= */

// When the panels at the left open, close or change width, the canvas starts somewhere else. This moves the view the other way, so what is
// drawn stays where it is on the screen. At the right nothing is needed, since the view starts from the left.
export default function useStayPut() {
  const { getViewport, setViewport } = useReactFlow()

  useEffect(() => {
    const canvas = document.querySelector('.react-flow') // Only one diagram is open at a time.
    if (!canvas) return
    let left = canvas.getBoundingClientRect().left
    const watch = new ResizeObserver(() => {
      const next = canvas.getBoundingClientRect().left
      if (next === left) return
      const view = getViewport()
      setViewport({ ...view, x: view.x + left - next })
      left = next
    })
    watch.observe(canvas)
    return () => watch.disconnect()
  }, [getViewport, setViewport])
}
