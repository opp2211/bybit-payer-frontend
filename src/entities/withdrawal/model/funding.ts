import type { Withdrawal } from './types'

const usdt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 8 })

export function fundingText({ availableUsdt, missingUsdt }: Withdrawal) {
  if (availableUsdt == null || missingUsdt == null) return 'Ожидает пополнения'
  return `Доступно ${usdt.format(availableUsdt)} USDT · Не хватает ${usdt.format(missingUsdt)} USDT`
}
