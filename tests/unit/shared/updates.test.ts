import { describe, expect, it } from 'vitest'
import { updateText } from '../../../shared/updates'


describe('updateText', () => {
  it('says where the check stands', () => {
    expect(updateText({ status: 'unsupported' })).toBe('')
    expect(updateText({ status: 'idle' })).toBe('')
    expect(updateText({ status: 'none' })).toBe('Aekumi is up to date')
    expect(updateText({ status: 'error' })).toBe('Could not check for updates')
    expect(updateText({ status: 'downloading', version: '0.2.0', percent: 41.6 })).toBe('Downloading version 0.2.0 (42%)')
    expect(updateText({ status: 'ready', version: '0.2.0' })).toBe('Version 0.2.0 is ready to install')
  })
})
