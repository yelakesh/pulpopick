import { describe, expect, it } from 'vitest'
import { typed } from './bocadillo'

describe('typed', () => {
  const sentences = ['0123456789', 'abcd']

  it('writes each sentence while it is being said', () => {
    expect(typed(sentences, 0)).toEqual([0, 0])
    expect(typed(sentences, 6.1)).toEqual([5, 0])
    expect(typed(sentences, 7.5)).toEqual([10, 0])
    expect(typed(sentences, 10)).toEqual([10, 4])
  })
})
