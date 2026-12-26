// JavaScript should be written in ECMAScript 5.1.

const karabiner = require('../lib/karabiner')

function from(keyCode, mandatory, optional) {
  var result = { key_code: keyCode }
  if ((mandatory && mandatory.length) || (optional && optional.length)) {
    result.modifiers = {}
    if (mandatory && mandatory.length) {
      result.modifiers.mandatory = mandatory
    }
    if (optional && optional.length) {
      result.modifiers.optional = optional
    }
  }
  return result
}

function toKey(keyCode, modifiers, extra) {
  var result = { key_code: keyCode }
  if (modifiers && modifiers.length) {
    result.modifiers = modifiers
  }
  if (extra) {
    Object.keys(extra).forEach(function (key) {
      result[key] = extra[key]
    })
  }
  return result
}

function appIf(bundleIdentifiers) {
  return {
    type: 'frontmost_application_if',
    bundle_identifiers: bundleIdentifiers,
  }
}

function appUnless(bundleIdentifiers) {
  return {
    type: 'frontmost_application_unless',
    bundle_identifiers: bundleIdentifiers,
  }
}

function basic(keyCode, mandatory, to, conditions, description, optional) {
  var result = {
    type: 'basic',
    from: from(keyCode, mandatory || [], optional || ['caps_lock']),
    to: to,
  }
  if (conditions && conditions.length) {
    result.conditions = conditions
  }
  if (description) {
    result.description = description
  }
  return result
}

// On the Brazilian ABNT2 layout, macOS apps name punctuation keys by the
// character they type, so a Windows shortcut can need a different physical key.
var abnt2 = {
  type: 'input_source_if',
  input_sources: [
    { input_source_id: '^com\\.apple\\.keylayout\\.Brazilian-ABNT2$' },
  ],
}

// Option with a letter or a digit types characters on many layouts (@ and
// brackets on German), so those shortcuts need a US or ABNT2 input source.
var usOrAbnt2 = {
  type: 'input_source_if',
  input_sources: [
    {
      input_source_id:
        '^com\\.apple\\.keylayout\\.(US|ABC|USInternational-PC|Brazilian-ABNT2)$',
    },
  ],
}

var vscodeBundles = karabiner.bundleIdentifiers.visualStudioCode.concat([
  '^com\\.microsoft\\.VSCodeInsiders$',
  '^com\\.vscodium$',
])

// VS Code's editor and integrated terminal share one bundle identifier. The
// focused element tells them apart:
// - AXTextArea: the editor.
// - AXTextField: the terminal (xterm.js sets aria-multiline="false"), but also
//   rename boxes and input prompts, so chords that mean different things in a
//   shell and in a text box send both actions.
// - AXStaticText: command palette, Quick Open and suggestion popups, which move
//   accessibility focus to the highlighted row.
// - AXRow or AXOutline: the Explorer and other trees.
function addVisualStudioCode(manipulators, focusedRole) {
  var vscode = appIf(vscodeBundles)
  var terminal = [
    vscode,
    { type: 'variable_if', name: focusedRole, value: 'AXTextField' },
  ]
  var editor = [
    vscode,
    { type: 'variable_unless', name: focusedRole, value: 'AXTextField' },
  ]
  var popup = [
    vscode,
    { type: 'variable_if', name: focusedRole, value: 'AXStaticText' },
  ]
  var list = [
    vscode,
    {
      type: 'expression_if',
      expression:
        focusedRole + " == 'AXRow' or " + focusedRole + " == 'AXOutline'",
    },
  ]

  // Each row: from key, from modifiers, then one [key, modifiers] per output.
  function add(conditions, rows) {
    rows.forEach(function (row) {
      var to = row.slice(2).map(function (output) {
        return toKey(output[0], output[1])
      })
      manipulators.push(
        basic(row[0], row[1], to, conditions, 'VS Code: Windows shortcut.')
      )
    })
  }

  var ctrl = ['control']
  var ctrlShift = ['control', 'shift']
  var ctrlAlt = ['control', 'option']
  var shiftAlt = ['shift', 'option']
  var control = ['left_control']
  var controlShift = ['left_control', 'left_shift']
  var controlCommand = ['left_control', 'left_command']
  var command = ['left_command']
  var commandShift = ['left_command', 'left_shift']
  var commandOption = ['left_command', 'left_option']

  // ABNT2: these go first, ahead of the rules that assume a US layout.
  add([vscode, abnt2], [
    ['grave_accent_and_tilde', ctrl, ['open_bracket', controlShift]],
    ['open_bracket', ctrlShift, ['close_bracket', commandOption]],
    ['close_bracket', ctrlShift, ['backslash', commandOption]],
    ['backslash', ctrlShift, ['non_us_backslash', commandShift]],
    ['non_us_pound', ctrlShift, ['non_us_backslash', commandShift]],
    ['slash', ctrlShift, ['international1', commandShift]],
    ['slash', ctrlAlt, ['international1', commandOption]],
    ['page_up', ctrl, ['close_bracket', commandShift]],
    ['page_down', ctrl, ['backslash', commandShift]],
    ['open_bracket', ['left_option'], ['close_bracket', ['left_option']]],
    ['close_bracket', ['left_option'], ['backslash', ['left_option']]],
  ])
  // In the terminal these chords stay shell control characters.
  add(editor.concat([abnt2]), [
    ['open_bracket', ctrl, ['close_bracket', command]],
    ['close_bracket', ctrl, ['backslash', command]],
    ['backslash', ctrl, ['non_us_backslash', command]],
    ['non_us_pound', ctrl, ['non_us_backslash', command]],
    ['slash', ctrl, ['international1', command]],
    ['semicolon', ctrlShift, ['slash', commandShift]],
  ])

  // The terminal, which shares AXTextField with single-line inputs. Those get
  // both actions only for C, A, X, Z and Y.
  add(terminal, [
    // Order matters: the first output must not undo the second.
    ['c', ctrl, ['c', command], ['c', control]],
    ['a', ctrl, ['a', control], ['a', command]],
    ['x', ctrl, ['x', control], ['x', command]],
    ['z', ctrl, ['z', control], ['z', command]],
    ['y', ctrl, ['y', control], ['z', commandShift]],
    ['c', ctrlShift, ['c', command]],
    ['v', ctrlShift, ['v', command]],
    ['5', ctrlShift, ['5', controlShift]],
    ['2', ctrlShift, ['2', controlShift]],
    ['6', ctrlShift, ['6', controlShift]],
    ['home', ctrl, ['home', command]],
    ['end', ctrl, ['end', command]],
    ['up_arrow', ctrl, ['up_arrow', command]],
    ['down_arrow', ctrl, ['down_arrow', command]],
    ['up_arrow', ctrlShift, ['up_arrow', commandShift]],
    ['down_arrow', ctrlShift, ['down_arrow', commandShift]],
    ['left_arrow', ['option'], ['left_arrow', ['left_option']]],
    ['right_arrow', ['option'], ['right_arrow', ['left_option']]],
  ])
  // Shell control characters. One-line inputs get them too, so only the ones a
  // shell user needs: tmux, end of input, cut line, clear screen, nano's save,
  // fuzzy find, clear line and delete word. Ctrl+G, Q and R are covered by the
  // VS Code rules below.
  add(
    terminal,
    ['b', 'd', 'k', 'l', 'o', 't', 'u', 'w'].map(function (keyCode) {
      return [keyCode, ctrl, [keyCode, control]]
    })
  )

  // Two-stroke chords: the second stroke is Command on macOS even where the same
  // key alone is Control. firstStrokes rows: from key, to key, conditions.
  var chords = [
    {
      name: 'windows_keyboard_for_mac_vscode_chord',
      secondStrokes: [
        'e', 'k', 'r', 'q', 'm',
        'up_arrow', 'down_arrow', 'left_arrow', 'right_arrow',
      ],
      firstStrokes: [['k', 'k', editor]],
    },
    // Ctrl+; runs tests. ABNT2 types ; on another key. K is a second stroke here
    // so that it does not start a Ctrl+K chord that VS Code is not in.
    {
      name: 'windows_keyboard_for_mac_vscode_test_chord',
      secondStrokes: ['e', 'k', 'r', 'm'],
      firstStrokes: [
        ['semicolon', 'slash', editor.concat([abnt2])],
        ['semicolon', 'semicolon', editor],
      ],
    },
  ]
  function clearChord(chord) {
    return { set_variable: { name: chord.name, value: 0 } }
  }
  chords.forEach(function (chord) {
    chord.secondStrokes.forEach(function (keyCode) {
      manipulators.push(
        basic(
          keyCode,
          ctrl,
          [toKey(keyCode, command), clearChord(chord)],
          editor.concat([
            {
              type: 'expression_if',
              expression:
                'system.now.milliseconds - ' + chord.name + ' < 5000',
            },
          ]),
          'VS Code: second stroke of a chord.'
        )
      )
    })
  })
  // Every first stroke must come after every second one: any later key press,
  // Ctrl included, cancels the delayed action and so ends the chord. The time
  // check above ends it too, in case the keyboard disconnects before that.
  chords.forEach(function (chord) {
    chord.firstStrokes.forEach(function (row) {
      var manipulator = basic(
        row[0],
        ctrl,
        [
          toKey(row[1], command),
          {
            set_variable: {
              name: chord.name,
              expression: 'system.now.milliseconds',
            },
          },
        ],
        row[2],
        'VS Code: first stroke of a chord.'
      )
      manipulator.to_delayed_action = { to_if_canceled: [clearChord(chord)] }
      manipulator.parameters = {
        'basic.to_delayed_action_delay_milliseconds': 5000,
      }
      manipulators.push(manipulator)
    })
  })

  // The terminal's suggestion popup also reports AXStaticText. Control+C is
  // unbound elsewhere in VS Code for macOS, so sending it too is harmless.
  add(popup, [['c', ctrl, ['c', command], ['c', control]]])
  // Home and End still move within the line being typed.
  add(popup, [
    ['home', ['shift'], ['left_arrow', commandShift]],
    ['home', [], ['left_arrow', command]],
    ['end', ['shift'], ['right_arrow', commandShift]],
    ['end', [], ['right_arrow', command]],
  ])

  // Trees: VS Code for macOS opens with Command+Down (Return renames), trashes
  // with Command+Delete and opens to the side with Control+Return.
  add(list, [
    ['return_or_enter', [], ['down_arrow', command]],
    ['keypad_enter', [], ['down_arrow', command]],
    ['return_or_enter', ctrl, ['return_or_enter', control]],
    ['f2', [], ['return_or_enter']],
    ['delete_forward', [], ['delete_or_backspace', command]],
    ['delete_forward', ['shift'], ['delete_or_backspace', commandOption]],
  ])

  // Chords where VS Code for macOS uses Control, as Windows uses Ctrl.
  add([vscode], [
    ['grave_accent_and_tilde', ctrl, ['grave_accent_and_tilde', control]],
    ['grave_accent_and_tilde', ctrlShift, ['grave_accent_and_tilde', controlShift]],
    ['g', ctrl, ['g', control]],
    ['g', ctrlShift, ['g', controlShift]],
    ['r', ctrl, ['r', control]],
    ['r', ctrlShift, ['r', controlShift]],
    ['q', ctrl, ['q', control]],
    ['q', ctrlShift, ['q', controlShift]],
    ['m', ctrl, ['m', controlShift]],
    ['up_arrow', ctrl, ['page_up', control]],
    ['down_arrow', ctrl, ['page_down', control]],
    // Not bound on Windows; the generic rule would copy lines on macOS.
    ['up_arrow', ctrlShift, ['up_arrow', controlShift]],
    ['down_arrow', ctrlShift, ['down_arrow', controlShift]],
  ])

  // Chords that are different keys on macOS.
  add([vscode], [
    ['e', ctrl, ['p', command]],
    ['h', ctrl, ['f', commandOption]],
    ['spacebar', ctrlShift, ['spacebar', commandShift]],
    ['open_bracket', ctrlShift, ['open_bracket', commandOption]],
    ['close_bracket', ctrlShift, ['close_bracket', commandOption]],
    ['page_up', ctrl, ['open_bracket', commandShift]],
    ['page_down', ctrl, ['close_bracket', commandShift]],
    ['page_up', ctrlShift, ['k', command], ['left_arrow', commandShift]],
    ['page_down', ctrlShift, ['k', command], ['right_arrow', commandShift]],
    ['i', ctrlAlt, ['i', controlCommand]],
    ['left_arrow', ctrlAlt, ['left_arrow', controlCommand]],
    ['right_arrow', ctrlAlt, ['right_arrow', controlCommand]],
  ])
  // With "Use F1, F2, etc. keys as standard function keys" off, macOS needs fn
  // to see an F-key. With it on, fn would turn the F-key into a media key.
  var standardFunctionKeys = 'system.use_fkeys_as_standard_function_keys'
  ;[
    ['variable_if', []],
    ['variable_unless', ['fn']],
  ].forEach(function (variant) {
    var setting = { type: variant[0], name: standardFunctionKeys, value: true }
    var fnCommand = variant[1].concat(command)
    var fnCommandShift = variant[1].concat(commandShift)
    add([vscode, setting], [
      ['f2', ctrl, ['f2', fnCommand]],
      ['f2', ctrlShift, ['f2', fnCommandShift]],
      ['f3', ctrl, ['f3', fnCommand]],
      ['f3', ctrlShift, ['f3', fnCommandShift]],
      ['f5', ctrlShift, ['f5', fnCommandShift]],
      ['f12', ctrl, ['f12', fnCommand]],
      ['f12', ctrlShift, ['f12', fnCommandShift]],
    ])
  })
  // The other Ctrl+Alt chords VS Code binds are Command+Option on macOS. Other
  // letters stay as they are: Command+Option+H and D are macOS shortcuts.
  add(
    [vscode],
    [
      'b', 'c', 'f', 'o', 's', 'v', 'y', 'up_arrow', 'down_arrow', 'page_up',
      'page_down', 'return_or_enter', 'delete_or_backspace', 'period', 'slash',
    ].map(function (keyCode) {
      return [keyCode, ctrlAlt, [keyCode, commandOption]]
    })
  )

  // Outside the terminal. Ctrl+Space is the macOS input-source shortcut, so
  // trigger suggestions with VS Code's other binding, Option+Escape.
  add(editor, [
    ['spacebar', ctrl, ['escape', ['left_option']]],
    ['left_arrow', shiftAlt, ['left_arrow', controlShift]],
    ['right_arrow', shiftAlt, ['right_arrow', controlShift]],
    ['left_arrow', ['option'], ['hyphen', control]],
    ['right_arrow', ['option'], ['hyphen', controlShift]],
  ])
  var typing = editor.concat([usOrAbnt2])
  add(typing, [
    ['r', shiftAlt, ['r', commandOption]],
    ['c', shiftAlt, ['c', commandOption]],
    ['period', shiftAlt, ['period', commandOption]],
    ['0', shiftAlt, ['0', commandOption]],
    ['1', shiftAlt, ['1', controlCommand]],
    ['9', shiftAlt, ['9', controlCommand]],
  ])
  // Left Alt only, so that AltGr still types characters.
  add(
    typing,
    ['c', 'w', 'r', 'l', 'p'].map(function (keyCode) {
      return [keyCode, ['left_option'], [keyCode, commandOption]]
    })
  )
  add(
    typing,
    karabiner.numbers.map(function (keyCode) {
      return [keyCode, ['left_option'], [keyCode, control]]
    })
  )
}

// Browser shortcuts whose macOS keys differ from the Windows ones.
function addBrowsers(manipulators, browserBundles, focusedRole) {
  var chromiumBundles = [
    '^com\\.google\\.Chrome',
    '^com\\.brave\\.Browser',
    '^com\\.microsoft\\.Edge',
    '^com\\.microsoft\\.edgemac',
    '^com\\.operasoftware\\.Opera',
    '^company\\.thebrowser\\.Browser$',
  ]
  var command = ['left_command']
  var commandShift = ['left_command', 'left_shift']
  var commandOption = ['left_command', 'left_option']

  function add(bundles, rows) {
    rows.forEach(function (row) {
      manipulators.push(
        basic(
          row[0],
          row[1],
          [toKey(row[2], row[3])],
          [appIf(bundles)],
          'Browser: Windows shortcut.'
        )
      )
    })
  }

  // Where the general rows below differ. Edge keeps Downloads on another chord,
  // and Command+Shift+R opens Reader in Safari.
  add(
    ['^com\\.microsoft\\.Edge', '^com\\.microsoft\\.edgemac'],
    [['j', ['control'], 'l', commandOption]]
  )
  add(['^com\\.apple\\.Safari$'], [
    ['f5', ['control'], 'r', commandOption],
    ['f5', ['shift'], 'r', commandOption],
    ['r', ['control', 'shift'], 'r', commandOption],
  ])

  add(browserBundles, [
    ['delete_forward', ['control', 'shift'], 'delete_or_backspace', commandShift],
    ['d', ['left_option'], 'l', command],
    ['f6', [], 'l', command],
    ['f11', [], 'f', ['left_control', 'left_command']],
    ['f12', [], 'i', commandOption],
    ['i', ['control', 'shift'], 'i', commandOption],
    ['f3', [], 'g', command],
    ['f3', ['shift'], 'g', commandShift],
    ['f5', ['control'], 'r', commandShift],
    // Command+Shift+Q would log out of macOS.
    ['q', ['control', 'shift'], 'q', command],
  ])
  add(chromiumBundles.concat(['^com\\.apple\\.Safari$']), [
    // Firefox has its own Option+Home.
    ['home', ['option'], 'h', commandShift],
    ['h', ['control'], 'y', command],
  ])
  add(
    [
      '^org\\.mozilla\\.firefox$',
      '^org\\.mozilla\\.firefoxdeveloperedition$',
      '^org\\.mozilla\\.nightly$',
    ],
    [['h', ['control'], 'h', commandShift]]
  )
  add(chromiumBundles, [
    ['j', ['control'], 'j', commandShift],
    ['j', ['control', 'shift'], 'j', commandOption],
    ['o', ['control', 'shift'], 'b', commandOption],
  ])
  // View source only while the page itself has focus, so that Ctrl+U still
  // underlines in web editors.
  manipulators.push(
    basic(
      'u',
      ['control'],
      [toKey('u', commandOption)],
      [
        appIf(chromiumBundles),
        { type: 'variable_if', name: focusedRole, value: 'AXWebArea' },
      ],
      'Browser: Windows shortcut.'
    )
  )
}

function main() {
  var remoteBundles = [].concat(
    karabiner.bundleIdentifiers.remoteDesktop,
    karabiner.bundleIdentifiers.virtualMachine,
    karabiner.bundleIdentifiers.vnc,
    [
      '^com\\.microsoft\\.windowsapp$',
      '^com\\.jumpdesktop\\.JumpDesktop$',
      '^tv\\.parsec\\.www$',
    ]
  )
  var terminalBundles = [].concat(karabiner.bundleIdentifiers.terminal, [
    '^com\\.github\\.wez\\.wezterm$',
    '^dev\\.warp\\.Warp$',
    '^dev\\.warp\\.Warp-Stable$',
  ])
  var browserBundles = [].concat(karabiner.bundleIdentifiers.browser, [
    '^com\\.google\\.Chrome\\.beta$',
    '^com\\.google\\.Chrome\\.canary$',
    '^com\\.operasoftware\\.Opera',
    '^company\\.thebrowser\\.Browser$',
  ])
  var finderBundles = karabiner.bundleIdentifiers.finder
  var remoteUnless = appUnless(remoteBundles)
  var genericControlUnless = appUnless(
    remoteBundles.concat(terminalBundles)
  )
  var finderItemConditions = [
    appIf(finderBundles),
    {
      type: 'variable_unless',
      name: 'accessibility.focused_ui_element.role_string',
      value: 0,
    },
    {
      type: 'variable_unless',
      name: 'accessibility.focused_ui_element.role_string',
      value: '',
    },
    {
      type: 'expression_unless',
      expression: "accessibility.focused_ui_element.role_string like 'AXText*'",
    },
  ]
  var manipulators = []

  // In browsers and VS Code, Home and End move within a line only while a text
  // control is focused: Command+Left is Back in a browser. Other apps do not all
  // report a role, so they get the mapping always. With Ctrl they send
  // Command+Up and Down, which never navigate back, so no check there.
  var focusedRole = 'accessibility.focused_ui_element.role_string'
  var textEditingConditions = [
    remoteUnless,
    {
      type: 'expression_if',
      // Web inputs with role="combobox", as search boxes often are.
      expression:
        focusedRole + " like 'AXText*' or " + focusedRole + " == 'AXComboBox'",
    },
  ]

  addVisualStudioCode(manipulators, focusedRole)
  addBrowsers(manipulators, browserBundles, focusedRole)

  // Terminal application shortcuts. All other Ctrl chords remain native in
  // terminal applications, including Ctrl+C as Interrupt.
  ;['c', 'v', 'n', 't', 'w'].forEach(function (keyCode) {
    manipulators.push(
      basic(
        keyCode,
        ['control', 'shift'],
        [toKey(keyCode, ['left_command'])],
        [appIf(terminalBundles)],
        'Ctrl+Shift+' + keyCode.toUpperCase() +
          ' uses the corresponding terminal application command.'
      )
    )
  })

  // Global Windows system chords that must run before the generic Ctrl rules.
  manipulators.push(
    basic(
      'escape',
      ['control', 'shift'],
      [
        {
          software_function: {
            open_application: {
              bundle_identifier: 'com.apple.ActivityMonitor',
            },
          },
        },
      ],
      [remoteUnless],
      'Ctrl+Shift+Escape opens Activity Monitor.'
    )
  )
  manipulators.push(
    basic(
      'delete_forward',
      ['control', 'option'],
      [toKey('q', ['left_control', 'left_command'])],
      [remoteUnless],
      'Ctrl+Alt+Delete locks the Mac.'
    )
  )
  ;['3', '4', '5'].forEach(function (keyCode) {
    manipulators.push(
      basic(
        keyCode,
        ['control', 'shift'],
        [toKey(keyCode, ['left_command', 'left_shift'])],
        [remoteUnless],
        'Ctrl+Shift+' + keyCode + ' uses the corresponding macOS screenshot command.'
      )
    )
  })

  // Finder file operations. The Accessibility guards keep filename and search
  // field editing native.
  manipulators.push(
    basic(
      'x',
      ['control'],
      [
        toKey('c', ['left_command']),
        {
          set_variable: {
            name: 'windows_keyboard_for_mac_finder_cut',
            value: 1,
          },
        },
      ],
      finderItemConditions,
      'Ctrl+X marks selected Finder items for moving.'
    )
  )
  manipulators.push(
    basic(
      'v',
      ['control'],
      [
        toKey('v', ['left_command', 'left_option']),
        {
          set_variable: {
            name: 'windows_keyboard_for_mac_finder_cut',
            value: 0,
          },
        },
      ],
      finderItemConditions.concat([
        {
          type: 'variable_if',
          name: 'windows_keyboard_for_mac_finder_cut',
          value: 1,
        },
      ]),
      'Ctrl+V moves Finder items after Ctrl+X.'
    )
  )
  manipulators.push(
    basic(
      'v',
      ['control'],
      [toKey('v', ['left_command'])],
      finderItemConditions.concat([
        {
          type: 'variable_unless',
          name: 'windows_keyboard_for_mac_finder_cut',
          value: 1,
        },
      ]),
      'Ctrl+V remains normal paste when no Finder cut is pending.'
    )
  )
  manipulators.push(
    basic(
      'f2',
      [],
      [toKey('return_or_enter')],
      finderItemConditions,
      'F2 renames the selected Finder item.'
    )
  )
  manipulators.push(
    basic(
      'return_or_enter',
      [],
      [toKey('down_arrow', ['left_command'])],
      finderItemConditions,
      'Enter opens the selected Finder item.'
    )
  )
  manipulators.push(
    basic(
      'delete_forward',
      ['shift'],
      [toKey('delete_or_backspace', ['left_command', 'left_option'])],
      finderItemConditions,
      'Shift+Delete requests immediate Finder deletion.'
    )
  )
  manipulators.push(
    basic(
      'delete_forward',
      [],
      [toKey('delete_or_backspace', ['left_command'])],
      finderItemConditions,
      'Delete moves the selected Finder item to Trash.'
    )
  )
  manipulators.push(
    basic(
      'delete_or_backspace',
      [],
      [toKey('close_bracket', ['left_command'])],
      finderItemConditions.concat([abnt2]),
      'Backspace navigates back in Finder outside text editing (ABNT2).'
    )
  )
  manipulators.push(
    basic(
      'delete_or_backspace',
      [],
      [toKey('open_bracket', ['left_command'])],
      finderItemConditions,
      'Backspace navigates back in Finder outside text editing.'
    )
  )

  // Windows text navigation and deletion.
  manipulators.push(
    basic('home', ['control', 'shift'], [toKey('up_arrow', ['left_command', 'left_shift'])], [remoteUnless], 'Ctrl+Shift+Home selects to the start of the document.'),
    basic('home', ['control'], [toKey('up_arrow', ['left_command'])], [remoteUnless], 'Ctrl+Home moves to the start of the document.'),
    basic('end', ['control', 'shift'], [toKey('down_arrow', ['left_command', 'left_shift'])], [remoteUnless], 'Ctrl+Shift+End selects to the end of the document.'),
    basic('end', ['control'], [toKey('down_arrow', ['left_command'])], [remoteUnless], 'Ctrl+End moves to the end of the document.')
  )
  ;[
    [appUnless(remoteBundles.concat(browserBundles, vscodeBundles))],
    textEditingConditions,
  ].forEach(function (conditions) {
    manipulators.push(
      basic('home', ['shift'], [toKey('left_arrow', ['left_command', 'left_shift'])], conditions, 'Shift+Home selects to the start of the line.'),
      basic('home', [], [toKey('left_arrow', ['left_command'])], conditions, 'Home moves to the start of the line.'),
      basic('end', ['shift'], [toKey('right_arrow', ['left_command', 'left_shift'])], conditions, 'Shift+End selects to the end of the line.'),
      basic('end', [], [toKey('right_arrow', ['left_command'])], conditions, 'End moves to the end of the line.')
    )
  })
  ;['left_arrow', 'right_arrow', 'up_arrow', 'down_arrow'].forEach(function (keyCode) {
    manipulators.push(
      basic(keyCode, ['control', 'shift'], [toKey(keyCode, ['left_option', 'left_shift'])], [remoteUnless], 'Ctrl+Shift+Arrow selects by word or paragraph.'),
      basic(keyCode, ['control'], [toKey(keyCode, ['left_option'])], [remoteUnless], 'Ctrl+Arrow moves by word or paragraph.')
    )
  })
  manipulators.push(
    basic('delete_or_backspace', ['control'], [toKey('delete_or_backspace', ['left_option'])], [remoteUnless], 'Ctrl+Backspace deletes the previous word.'),
    basic('delete_forward', ['control'], [toKey('delete_forward', ['left_option'])], [remoteUnless], 'Ctrl+Delete deletes the next word.'),
    basic('delete_forward', ['shift'], [toKey('delete_forward')], [remoteUnless], 'Shift+Delete deletes the next character in text controls.'),
    basic('insert', ['control'], [toKey('c', ['left_command'])], [remoteUnless], 'Ctrl+Insert copies.'),
    basic('insert', ['shift'], [toKey('v', ['left_command'])], [remoteUnless], 'Shift+Insert pastes.'),
    basic('f4', ['control'], [toKey('w', ['left_command'])], [remoteUnless], 'Ctrl+F4 closes the active document or tab.'),
    basic('y', ['control'], [toKey('z', ['left_command', 'left_shift'])], [genericControlUnless], 'Ctrl+Y performs Redo.')
  )

  // Browser and top-level window behavior.
  manipulators.push(
    basic('f4', ['option'], [toKey('w', ['left_command', 'left_shift'])], [appIf(browserBundles)], 'Alt+F4 closes the current browser window, including all tabs.')
  )
  manipulators.push(
    basic(
      'f4',
      ['option'],
      [
        {
          shell_command:
            "/usr/bin/osascript -e 'tell application id \"com.apple.finder\"' -e 'if (count of Finder windows) > 0 then close front Finder window' -e 'end tell'",
        },
      ],
      [appIf(finderBundles)],
      'Alt+F4 closes the front Finder window regardless of tab count.'
    )
  )
  manipulators.push(
    basic('f5', [], [toKey('r', ['left_command'])], [appIf(browserBundles)], 'F5 reloads the browser page.'),
    basic('f5', ['shift'], [toKey('r', ['left_command', 'left_shift'])], [appIf(browserBundles)], 'Shift+F5 reloads without cache where supported.'),
    basic('tab', ['option', 'shift'], [toKey('tab', ['left_command', 'left_shift'])], [remoteUnless], 'Alt+Shift+Tab switches applications backward.'),
    basic('tab', ['option'], [toKey('tab', ['left_command'])], [remoteUnless], 'Alt+Tab switches applications.'),
    basic('f4', ['option'], [toKey('w', ['left_command'])], [appUnless(remoteBundles.concat(browserBundles, finderBundles))], 'Alt+F4 closes the active window.'),
    basic('left_arrow', ['option'], [toKey('close_bracket', ['left_command'])], [remoteUnless, abnt2], 'Alt+Left navigates back (ABNT2).'),
    basic('right_arrow', ['option'], [toKey('backslash', ['left_command'])], [remoteUnless, abnt2], 'Alt+Right navigates forward (ABNT2).'),
    basic('left_arrow', ['option'], [toKey('open_bracket', ['left_command'])], [remoteUnless], 'Alt+Left navigates back.'),
    basic('right_arrow', ['option'], [toKey('close_bracket', ['left_command'])], [remoteUnless], 'Alt+Right navigates forward.')
  )

  // Use the native Spotlight key; launching the app can leave its UI hidden on Tahoe.
  // Windows-key actions. Standard PC keyboards report the Windows key as
  // Command on macOS, so no modifier swap is required by this edition.
  manipulators.push(
    basic('spacebar', ['command'], [toKey('spacebar', ['left_control'])], [remoteUnless], 'Win+Space invokes the standard macOS next-input-source shortcut.'),
    basic('e', ['command'], [{ software_function: { open_application: { bundle_identifier: 'com.apple.finder' } } }], [remoteUnless], 'Win+E opens Finder.'),
    basic('i', ['command'], [{ software_function: { open_application: { bundle_identifier: 'com.apple.systempreferences' } } }], [remoteUnless], 'Win+I opens System Settings.'),
    basic('r', ['command'], [{ apple_vendor_keyboard_key_code: 'spotlight', repeat: false }], [remoteUnless], 'Win+R opens Spotlight.'),
    basic('s', ['command'], [{ apple_vendor_keyboard_key_code: 'spotlight', repeat: false }], [remoteUnless], 'Win+S opens Spotlight.'),
    basic('l', ['command'], [toKey('q', ['left_control', 'left_command'])], [remoteUnless], 'Win+L locks the Mac.'),
    basic('tab', ['command'], [toKey('mission_control')], [remoteUnless], 'Win+Tab opens Mission Control.'),
    basic('d', ['command'], [toKey('f11', ['fn'])], [remoteUnless], 'Win+D shows the desktop.'),
    basic('m', ['command'], [toKey('m', ['left_command', 'left_option'])], [remoteUnless], 'Win+M minimizes the active application windows.'),
    basic('period', ['command'], [toKey('spacebar', ['left_control', 'left_command'])], [remoteUnless], 'Win+Period opens Emoji & Symbols.'),
    basic('left_arrow', ['command'], [toKey('left_arrow', ['fn', 'left_control'])], [remoteUnless], 'Win+Left tiles the window left on macOS 15 or newer.'),
    basic('right_arrow', ['command'], [toKey('right_arrow', ['fn', 'left_control'])], [remoteUnless], 'Win+Right tiles the window right on macOS 15 or newer.'),
    basic('up_arrow', ['command'], [toKey('f', ['fn', 'left_control'])], [remoteUnless], 'Win+Up fills the desktop on macOS 15 or newer.'),
    basic('down_arrow', ['command'], [toKey('r', ['fn', 'left_control'])], [remoteUnless], 'Win+Down restores the window on macOS 15 or newer.'),
    basic('s', ['command', 'shift'], [toKey('4', ['left_command', 'left_shift'])], [remoteUnless], 'Win+Shift+S captures a selected area.')
  )

  ;['left_command', 'right_command'].forEach(function (keyCode) {
    var tap = basic(
      keyCode,
      [],
      [toKey(keyCode, [], { lazy: true })],
      [remoteUnless],
      'Tap the Windows key to open Spotlight.',
      []
    )
    tap.to_if_alone = [
      {
        apple_vendor_keyboard_key_code: 'spotlight',
        repeat: false,
      },
    ]
    tap.parameters = { 'basic.to_if_alone_timeout_milliseconds': 250 }
    manipulators.push(tap)
  })

  // Print Screen and F-row compatibility.
  manipulators.push(
    basic('print_screen', ['option'], [toKey('4', ['left_command', 'left_shift']), toKey('spacebar')], [remoteUnless], 'Alt+Print Screen captures a window.'),
    basic('print_screen', [], [toKey('3', ['left_command', 'left_shift'])], [remoteUnless], 'Print Screen captures the full screen.')
  )

  // Explicit Ctrl-to-Command application shortcuts preserve Ctrl+Space,
  // Ctrl+Tab, terminal control sequences, and remote-session modifiers.
  var applicationKeys = karabiner.letters.concat(karabiner.numbers, [
    'hyphen',
    'equal_sign',
    'open_bracket',
    'close_bracket',
    'backslash',
    'semicolon',
    'quote',
    'grave_accent_and_tilde',
    'comma',
    'period',
    'slash',
    'return_or_enter',
    'keypad_enter',
    'keypad_plus',
    'keypad_hyphen',
    'keypad_0',
  ])
  applicationKeys.forEach(function (keyCode) {
    manipulators.push(
      basic(keyCode, ['control', 'shift'], [toKey(keyCode, ['left_command', 'left_shift'])], [genericControlUnless], 'Ctrl+Shift application shortcut.'),
      basic(keyCode, ['control'], [toKey(keyCode, ['left_command'])], [genericControlUnless], 'Ctrl application shortcut.')
    )
  })

  for (var index = 1; index <= 12; index += 1) {
    var functionKey = 'f' + index
    manipulators.push(
      basic(
        functionKey,
        [],
        [toKey(functionKey, ['fn'])],
        [
          {
            type: 'variable_unless',
            name: 'system.use_fkeys_as_standard_function_keys',
            value: true,
          },
        ],
        functionKey.toUpperCase() + ' remains a standard function key when media-key mode is enabled.',
        ['any']
      )
    )
  }

  console.log(
    JSON.stringify(
      {
        title: 'Windows Keyboard for Mac (community edition)',
        maintainers: ['Fuzzy-and-Fluffy'],
        rules: [
          {
            description:
              'Windows Keyboard for Mac: complete Windows-style shortcuts (all keyboards)',
            manipulators: manipulators,
          },
        ],
      },
      null,
      '  '
    )
  )
}

main()
