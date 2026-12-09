'use client'

import { useEditorI18n } from '@fabrics/core'
import { Video } from 'lucide-react'
import { cn } from '../lib/cn'
import { useFollowAgent } from '../store/use-follow-agent'
import { ActionButton } from './action-button'

/** The toolbar's switch for Follow the assistant: the camera follows what the agent builds. */
export function FollowAgentToggle({
  className,
  tooltipClassName,
}: {
  className?: string
  tooltipClassName?: string
}) {
  const i18n = useEditorI18n()
  const on = useFollowAgent((state) => state.on)
  const setOn = useFollowAgent((state) => state.setOn)
  return (
    <ActionButton
      aria-pressed={on}
      className={cn(
        on
          ? 'bg-violet-500/20 text-violet-600 dark:text-violet-300 dark:hover:text-accent-foreground'
          : 'hover:bg-black/4 hover:text-violet-600 dark:hover:text-violet-300',
        className,
      )}
      label={
        on
          ? i18n._({ id: 'editor.actionMenu.followAgentToggle.on', message: 'Follow the assistant: On' })
          : i18n._({
              id: 'editor.actionMenu.followAgentToggle.off',
              message: 'Follow the assistant: Off',
            })
      }
      onClick={() => setOn(!on)}
      size="icon"
      tooltipClassName={tooltipClassName}
      variant="ghost"
    >
      <Video className="h-6 w-6" />
    </ActionButton>
  )
}
