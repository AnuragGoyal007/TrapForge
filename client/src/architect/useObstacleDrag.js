import { useCallback, useEffect, useRef, useState } from 'react'
import { toWorld } from './placement.js'

export function useObstacleDrag(viewport, stage, select, drop) {
  const pointer = useRef(null)
  const [drag, setDrag] = useState(null)
  const dragging = Boolean(drag)

  function position(current) {
    return {
      type: current.type,
      x: current.x,
      y: current.y,
      point: toWorld(viewport.current, stage.current, current.x, current.y),
    }
  }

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
      if (!current?.active) return
      setDrag({
        type: current.type, x: current.x, y: current.y,
        point: toWorld(node, stage.current, current.x, current.y),
      })
    }
    function pan() {
      const current = pointer.current
      if (!current?.active) return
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
  }, [dragging, stage, viewport])

  function bind(type) {
    return {
      onPointerDown(event) {
        if (event.button !== 0 || event.pointerType === 'touch' || pointer.current) return
        const button = event.currentTarget
        const { clientX: x, clientY: y, pointerId: id } = event
        pointer.current = { id, type, button, x, y, startX: x, startY: y, active: false }
        button.setPointerCapture(id)
      },
      onPointerMove(event) {
        const current = pointer.current
        if (current?.id !== event.pointerId) return
        current.x = event.clientX
        current.y = event.clientY
        if (!current.active) {
          if (Math.hypot(current.x - current.startX, current.y - current.startY) < 7) return
          current.active = true
          select(type)
        }
        setDrag(position(current))
      },
      onPointerUp(event) {
        const current = pointer.current
        if (current?.id !== event.pointerId) return
        const point = current.active && toWorld(viewport.current, stage.current, event.clientX, event.clientY)
        reset()
        if (point) drop(point, type)
      },
      onPointerCancel(event) {
        if (pointer.current?.id === event.pointerId) reset()
      },
      onLostPointerCapture(event) {
        if (pointer.current?.id === event.pointerId) reset()
      },
    }
  }

  return { drag, bind }
}
