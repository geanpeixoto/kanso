const brlWholeFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

const brlCentsFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const numberWholeFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

const numberCentsFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatBRL(cents: number): string {
  const value = cents / 100
  if (cents % 100 === 0) {
    return brlWholeFormatter.format(value)
  }
  return brlCentsFormatter.format(value)
}

export function formatBRLNumber(cents: number): string {
  const value = cents / 100
  if (cents % 100 === 0) {
    return numberWholeFormatter.format(value)
  }
  return numberCentsFormatter.format(value)
}

export function getPercentValue(cents: number, totalIncomeCents: number): number {
  if (totalIncomeCents <= 0) {
    return 0
  }
  return (cents / totalIncomeCents) * 100
}

export function formatPercent(cents: number, totalIncomeCents: number): string {
  const pct = getPercentValue(cents, totalIncomeCents)
  const rounded = Math.round(pct * 10) / 10
  if (Number.isInteger(rounded)) {
    return `${rounded}%`
  }
  return `${rounded.toFixed(1).replace('.', ',')}%`
}

type ExprToken =
  | { readonly kind: 'number'; readonly value: number }
  | { readonly kind: 'op'; readonly op: '+' | '-' | '*' | '/' }
  | { readonly kind: 'lparen' }
  | { readonly kind: 'rparen' }

function parseLocaleNumberToken(raw: string): number | null {
  if (raw === '' || raw === '.' || raw === ',') {
    return null
  }

  const hasComma = raw.includes(',')
  const hasDot = raw.includes('.')

  let normalized = raw
  if (hasComma && hasDot) {
    normalized = raw.replace(/\./g, '').replace(',', '.')
  } else if (hasComma) {
    const commaParts = raw.split(',')
    if (commaParts.length > 2) {
      return null
    }
    normalized = raw.replace(',', '.')
  } else if (hasDot) {
    const parts = raw.split('.')
    const lastPart = parts[parts.length - 1]
    if (parts.length > 2 || (lastPart !== undefined && lastPart.length === 3)) {
      normalized = raw.replace(/\./g, '')
    }
  }

  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

function tokenizeExpression(input: string): readonly ExprToken[] | null {
  const tokens: ExprToken[] = []
  let i = 0

  while (i < input.length) {
    const ch = input[i]
    if (ch === undefined) {
      break
    }

    if (/\s/.test(ch)) {
      i += 1
      continue
    }

    if (/[0-9.,]/.test(ch)) {
      const start = i
      while (i < input.length && /[0-9.,]/.test(input[i] ?? '')) {
        i += 1
      }
      const value = parseLocaleNumberToken(input.slice(start, i))
      if (value === null) {
        return null
      }
      tokens.push({ kind: 'number', value })
      continue
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ kind: 'op', op: ch })
      i += 1
      continue
    }

    if (ch === '×') {
      tokens.push({ kind: 'op', op: '*' })
      i += 1
      continue
    }

    if (ch === '÷') {
      tokens.push({ kind: 'op', op: '/' })
      i += 1
      continue
    }

    if (ch === '(') {
      tokens.push({ kind: 'lparen' })
      i += 1
      continue
    }

    if (ch === ')') {
      tokens.push({ kind: 'rparen' })
      i += 1
      continue
    }

    return null
  }

  return tokens
}

export function evaluateNumericExpression(raw: string): number | null {
  const tokens = tokenizeExpression(raw)
  if (tokens === null || tokens.length === 0) {
    return null
  }

  let cursor = 0

  const peek = (): ExprToken | undefined => tokens[cursor]

  const parseExpression = (): number | null => {
    let left = parseTerm()
    if (left === null) {
      return null
    }

    while (true) {
      const token = peek()
      if (token?.kind !== 'op' || (token.op !== '+' && token.op !== '-')) {
        break
      }
      cursor += 1
      const right = parseTerm()
      if (right === null) {
        return null
      }
      left = token.op === '+' ? left + right : left - right
    }

    return left
  }

  const parseTerm = (): number | null => {
    let left = parseUnary()
    if (left === null) {
      return null
    }

    while (true) {
      const token = peek()
      if (token?.kind !== 'op' || (token.op !== '*' && token.op !== '/')) {
        break
      }
      cursor += 1
      const right = parseUnary()
      if (right === null) {
        return null
      }
      if (token.op === '/') {
        if (right === 0) {
          return null
        }
        left = left / right
      } else {
        left = left * right
      }
    }

    return left
  }

  const parseUnary = (): number | null => {
    const token = peek()
    if (token?.kind === 'op' && (token.op === '+' || token.op === '-')) {
      cursor += 1
      const operand = parseUnary()
      if (operand === null) {
        return null
      }
      return token.op === '-' ? -operand : operand
    }
    return parsePrimary()
  }

  const parsePrimary = (): number | null => {
    const token = peek()
    if (token === undefined) {
      return null
    }

    if (token.kind === 'number') {
      cursor += 1
      return token.value
    }

    if (token.kind === 'lparen') {
      cursor += 1
      const inner = parseExpression()
      if (inner === null) {
        return null
      }
      if (peek()?.kind !== 'rparen') {
        return null
      }
      cursor += 1
      return inner
    }

    return null
  }

  const result = parseExpression()
  if (result === null || cursor !== tokens.length || !Number.isFinite(result)) {
    return null
  }
  return result
}

export function parseBRLInput(raw: string): number | null {
  const cleaned = raw.replace(/R\$/gi, '').trim()
  if (cleaned === '') {
    return 0
  }

  const evaluated = evaluateNumericExpression(cleaned)
  if (evaluated === null || evaluated < 0) {
    return null
  }
  return Math.round(evaluated * 100)
}

export function parsePercentInput(raw: string): number | null {
  const cleaned = raw.replace(/%/g, '').trim()
  if (cleaned === '') {
    return 0
  }

  const evaluated = evaluateNumericExpression(cleaned)
  if (evaluated === null || evaluated < 0) {
    return null
  }
  return evaluated
}

export function parseIntegerInput(raw: string): number | null {
  const cleaned = raw.trim()
  if (cleaned === '') {
    return null
  }

  const evaluated = evaluateNumericExpression(cleaned)
  if (evaluated === null || evaluated < 0) {
    return null
  }
  return Math.round(evaluated)
}
