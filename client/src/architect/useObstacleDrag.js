import { useCallback, useEffect, useRef, useState } from 'react'
import { toWorld } from './placement.js'

export function useObstacleDrag(viewport, stage, select, drop) {
  const pointer = useRef(null)
  const consumedClick = useRef(null)
  const [drag, setDrag] = useState(null)
  const dragging = Boolean(drag)

  const position = useCallback(current => ({
      type: current.type,
      source: current.source,
      x: current.x,
      y: current.y,
      point: toWorld(viewport.current, stage.current, current.x, current.y),
  }), [stage, viewport])

  const reset = useCallback(() => {
    const current = pointer.current
    pointer.current = null
    setDrag(null)
    if (current?.button.hasPointerCapture(current.id)) current.button.releasePointerCapture(current.id)
  }, [])

  useEffect(() => {
    function escape(event) {
      if (event.key === 'Escape' && pointer.current) {
        event.preventDefault()
        reset()
      }
    }
    window.addEventListener('keydown', escape)
    window.addEventListener('blur', reset)
    return () => {
      window.removeEventListener('keydown', escape)
      window.removeEventListener('blur', reset)
    }
  }, [reset])

  useEffect(() => {
    if (!dragging) return
    const node = viewport.current
    let frame
    function updatePoint() {
      const current = pointer.current
      if (current) setDrag(position(current))
    }
    function pan() {
      const current = pointer.current
      if (!current) return
      const box = node.getBoundingClientRect()
      if (current.y >= box.top && current.y < box.bottom && current.x >= box.left && current.x < box.right) {
        const edge = Math.min(56, box.width * 0.14)
        const towardLeft = Math.max(0, 1 - (current.x - box.left) / edge)
        const towardRight = Math.max(0, 1 - (box.right - current.x) / edge)
        node.scrollLeft += (towardRight - towardLeft) * 13
      }
      frame = requestAnimationFrame(pan)
    }
    node.addEventListener('scroll', updatePoint, { passive: true })
    frame = requestAnimationFrame(pan)
    return () => {
      node.removeEventListener('scroll', updatePoint)
      cancelAnimationFrame(frame)
    }
  }, [dragging, position, viewport])

  function bind(type, source = null) {
    return {
      onPointerDown(event) {
        if (event.button !== 0 || event.pointerType === 'touch' || pointer.current) return
        const button = event.currentTarget
        const { clientX: x, clientY: y, pointerId: id } = event
        pointer.current = { id, type, button, source, x, y }
        consumedClick.current = source ? button : null
        button.setPointerCapture(id)
        if (!source) select(type)
        setDrag(position(pointer.current))
      },
      onPointerMove(event) {
        const current = pointer.current
        if (current?.id !== event.pointerId) return
        current.x = event.clientX
        current.y = event.clientY
        setDrag(position(current))
      },
      onPointerUp(event) {
        const current = pointer.current
        if (current?.id !== event.pointerId) return
        const point = toWorld(viewport.current, stage.current, event.clientX, event.clientY)
        reset()
        if (point) drop(point, current.type, current.source)
      },
      onPointerCancel(event) {
        if (pointer.current?.id === event.pointerId) reset()
      },
      onLostPointerCapture(event) {
        if (pointer.current?.id === event.pointerId) reset()
      },
    }
  }

  function suppressClick(event) {
    const consumed = event.detail > 0 && consumedClick.current === event.currentTarget
    consumedClick.current = null
    return consumed
  }

  return { drag, bind, suppressClick }
}
