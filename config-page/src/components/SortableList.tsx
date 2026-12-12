import { useRef, type ReactNode } from 'react'
import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'

type Move = (from: number, to: number) => void

function Item({ id, index, last, onMove, children }: {
  id: string
  index: number
  last: number
  onMove: Move
  children: (grip: ReactNode) => ReactNode
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id })
  const grip = useRef<HTMLButtonElement | null>(null)

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const to = e.key === 'ArrowUp' ? index - 1 : e.key === 'ArrowDown' ? index + 1 : null
    // While a keyboard drag runs, the sensor owns the arrows.
    if (to === null || isDragging) return listeners?.onKeyDown?.(e)
    e.preventDefault()
    if (to < 0 || to > last) return
    onMove(index, to)
    // Moving the node in the DOM drops focus.
    requestAnimationFrame(() => grip.current?.focus())
  }

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? 'relative z-10 bg-card shadow-card' : undefined}
    >
      {children(
        <button
          type="button"
          {...attributes}
          {...listeners}
          ref={(el) => {
            grip.current = el
            setActivatorNodeRef(el)
          }}
          onKeyDown={onKeyDown}
          aria-label="Reorder. Press space to lift, or use the up and down arrow keys."
          // touch-none: the grip must own touch gestures or the page scrolls instead of dragging.
          className="flex size-8 shrink-0 touch-none items-center justify-center rounded-control text-muted active:bg-raised"
        >
          <GripVertical className="size-5" aria-hidden />
        </button>,
      )}
    </div>
  )
}

export function SortableList<T extends { id: string }>({ items, onChange, children }: {
  items: T[]
  onChange: (next: T[]) => void
  children: (item: T, grip: ReactNode) => ReactNode
}) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const move: Move = (from, to) => onChange(arrayMove(items, from, to))
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    move(items.findIndex((i) => i.id === active.id), items.findIndex((i) => i.id === over.id))
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        {items.map((item, i) => (
          <Item key={item.id} id={item.id} index={i} last={items.length - 1} onMove={move}>
            {(grip) => children(item, grip)}
          </Item>
        ))}
      </SortableContext>
    </DndContext>
  )
}
