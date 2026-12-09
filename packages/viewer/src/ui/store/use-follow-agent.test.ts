import { beforeEach, describe, expect, test } from 'vitest'
import { FOLLOW_AGENT_STORAGE_KEY, useFollowAgent } from './use-follow-agent'

// Follow the assistant's switch and its pause: touching the camera pauses it and offers "Resume following";
// a new build starts it again; the switch itself is the person's, kept across sessions.
beforeEach(() => {
  useFollowAgent.setState({ on: true, paused: false, building: false })
})

describe('Follow the assistant', () => {
  test('is on until the person turns it off, and turning it off clears a pause', () => {
    expect(useFollowAgent.getState().on).toBe(true)
    useFollowAgent.getState().pause()
    expect(useFollowAgent.getState().paused).toBe(true)
    useFollowAgent.getState().setOn(false)
    expect(useFollowAgent.getState()).toMatchObject({ on: false, paused: false })
  })

  test('a pause waits for the person, and only matters while it is on', () => {
    useFollowAgent.setState({ on: false })
    useFollowAgent.getState().pause()
    expect(useFollowAgent.getState().paused).toBe(false)
    useFollowAgent.setState({ on: true })
    useFollowAgent.getState().pause()
    expect(useFollowAgent.getState().paused).toBe(true)
    useFollowAgent.getState().resume()
    expect(useFollowAgent.getState().paused).toBe(false)
  })

  test('a build that begins takes the camera again, even after a pause', () => {
    useFollowAgent.getState().pause()
    useFollowAgent.getState().beginBuild()
    expect(useFollowAgent.getState()).toMatchObject({ paused: false, building: true })
    useFollowAgent.getState().endBuild()
    expect(useFollowAgent.getState().building).toBe(false)
  })

  test('only the switch is kept across sessions', () => {
    const persisted = (
      useFollowAgent as unknown as {
        persist: { getOptions(): { partialize?: (state: unknown) => unknown; name?: string } }
      }
    ).persist.getOptions()
    expect(persisted.name).toBe(FOLLOW_AGENT_STORAGE_KEY)
    expect(persisted.partialize?.({ on: false, paused: true, building: true })).toEqual({
      on: false,
    })
  })

  test('the pill offers itself only to a paused follower during a build', () => {
    const shows = () => {
      const { on, paused, building } = useFollowAgent.getState()
      return on && paused && building
    }
    useFollowAgent.getState().beginBuild()
    expect(shows()).toBe(false)
    useFollowAgent.getState().pause()
    expect(shows()).toBe(true)
    useFollowAgent.getState().endBuild()
    expect(shows()).toBe(false)
  })
})
