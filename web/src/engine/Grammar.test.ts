import { describe, expect, it } from 'vitest'
import { CommandParser, type CommandTarget } from './CommandParser'
import {
  DIRECTIONS,
  SHORT_DIRECTIONS,
  VERB_FORMS,
  debugScriptName,
  helpText,
  joinWordOf,
  prefixesOf,
  typedAs,
  verbWord,
} from './Grammar'

/** A target that answers every call with the name of the method called. */
function recordingTarget(): CommandTarget {
  return new Proxy({ state: { settleQuests: () => ({}) } } as CommandTarget, {
    get: (target, name) =>
      name in target ? Reflect.get(target, name) : () => String(name),
  })
}

describe('Grammar', () => {
  it('every declared verb is understood by the parser', () => {
    const parser = new CommandParser(recordingTarget())
    for (const form of VERB_FORMS) {
      for (const verb of form.verbs) {
        const command =
          form.argument === 'none'
            ? verb
            : form.argument === 'exit'
              ? `${verb} north`
              : `${verb} thing`
        expect(parser.parse(command), command).not.toBe('unknown')
      }
    }
  })

  it('every direction and one-letter direction is understood by the parser', () => {
    const parser = new CommandParser(recordingTarget())
    for (const word of [...DIRECTIONS, ...Object.keys(SHORT_DIRECTIONS)]) {
      expect(parser.parse(word), word).toBe('move')
    }
  })

  it('the parser understands no verb the grammar lacks', () => {
    const parser = new CommandParser(recordingTarget())
    const declared = VERB_FORMS.flatMap((form) => form.verbs)
    for (const word of [
      'read',
      'drop',
      'listen',
      'discard',
      'xyzzy',
      'dance',
    ]) {
      expect(declared).not.toContain(word)
      expect(parser.parse(`${word} thing`), word).toBe('unknown')
    }
  })

  it('the parser takes the joining words the grammar declares', () => {
    const calls: string[] = []
    const target = new Proxy(recordingTarget(), {
      get: (t, name) =>
        name === 'use'
          ? (...args: string[]) => (calls.push(args.join('|')), 'use')
          : Reflect.get(t, name),
    })
    const parser = new CommandParser(target)
    for (const form of VERB_FORMS) {
      for (const word of form.joins?.words ?? []) {
        if (form.verbs[0] !== 'use') continue
        parser.parse(`use rope ${word} chain`)
      }
    }
    expect(calls).toEqual(['rope|chain', 'rope|chain'])
  })

  it('prefixesOf lists every verb of a form with a trailing space', () => {
    expect(prefixesOf('pick up')).toEqual([
      'take ',
      'pick up ',
      'grab ',
      'get ',
    ])
  })

  it('builds the help screen the player has always seen', () => {
    expect(helpText()).toBe(
      '[bold]Available Commands:[/bold]\n' +
        '\n' +
        '[bold]Movement:[/bold]\n' +
        '  go <direction>, move <direction>, <direction>, <short_direction> ' +
        '(e.g., go north, move north, north, n)\n' +
        '\n' +
        '[bold]Interaction:[/bold]\n' +
        '  talk to <character>, speak to <character>, converse with <character>\n' +
        '  say <word(s)> to <character>\n' +
        '  buy <item> from <character>\n' +
        '\n' +
        '[bold]Examination:[/bold]\n' +
        '  look, observe, survey, l\n' +
        '  look at <object>, inspect <object>, examine <object>, check <object>\n' +
        '  search, investigate\n' +
        '\n' +
        '[bold]Inventory Management:[/bold]\n' +
        '  take <item>, pick up <item>, grab <item>, get <item>\n' +
        '  use <item>, use <item> with <item or character>\n' +
        '  inventory, i, inv\n' +
        '  open <container>\n' +
        '  close <container>\n' +
        '\n' +
        '[bold]Magic:[/bold]\n' +
        '  cast <spell>\n' +
        '  cast <spell> on <object/character>\n' +
        '  spells\n' +
        '\n' +
        '[bold]Game Management:[/bold]\n' +
        '  save [name], load [name]\n' +
        '  help, ?\n' +
        '  quit, exit\n' +
        '\n' +
        '[bold]Miscellaneous:[/bold]\n' +
        '  sleep, rest, wait\n' +
        '  hint\n' +
        '  map\n' +
        '  stats\n',
    )
  })
})

describe('verbWord and joinWordOf', () => {
  it('gives back a verb the grammar has, and refuses one it lacks', () => {
    expect(verbWord('examine')).toBe('examine')
    expect(() => verbWord('give')).toThrow('No grammar for "give"')
  })

  it.each([
    ['use', 'with'],
    ['cast', 'on'],
    ['buy', 'from'],
    ['say', 'to'],
  ])('joins "%s" with "%s"', (verb, word) => {
    expect(joinWordOf(verb)).toBe(word)
  })

  it('refuses a verb that joins nothing', () => {
    expect(() => joinWordOf('take')).toThrow('"take" joins nothing')
  })
})

describe('typedAs', () => {
  it.each<[string, string, string | null]>([
    ['load', 'load', ''],
    ['  LOAD  ', 'load', ''],
    ['load My-Save', 'load', 'My-Save'],
    ['Load\t  two words ', 'load', 'two words'],
    ['loader', 'load', null],
    ['reload', 'load', null],
    ['save', 'load', null],
    ['', 'load', null],
    ['save slot', 'save', 'slot'],
    ['quit', 'quit', ''],
    ['Exit', 'quit', ''],
    ['quit now', 'quit', null],
    ['pick up rope', 'take', 'rope'],
  ])('reads "%s" as a "%s" command: %j', (line, verb, rest) => {
    expect(typedAs(line, verb)).toBe(rest)
  })
})

describe('debugScriptName', () => {
  it.each<[string, string | null]>([
    ['debug act1', 'act1'],
    [' DEBUG  Act1 ', 'act1'],
    ['debug', null],
    ['debug two words', null],
    ['debugger act1', null],
  ])('reads "%s" as %j', (line, name) => {
    expect(debugScriptName(line)).toBe(name)
  })

  it('is no command of the grammar', () => {
    expect(VERB_FORMS.flatMap((form) => form.verbs)).not.toContain('debug')
  })
})
