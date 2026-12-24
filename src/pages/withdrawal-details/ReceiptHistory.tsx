import { ChevronDown, FileCheck2, FileText, Mail } from 'lucide-react'
import { useState } from 'react'

import type {
  EmailReceiptCheck,
  ReceiptField,
  WithdrawalDetails,
} from '@/entities/withdrawal/model/types'
import { formatPhone, formatRub } from '@/shared/lib/formatters'
import { Badge } from '@/shared/ui/Badge'
import { Card } from '@/shared/ui/Card'
import { CopyValue } from '@/shared/ui/CopyValue'
import { EmptyState } from '@/shared/ui/QueryState'

const moscowTime = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'short',
  timeStyle: 'medium',
  timeZone: 'Europe/Moscow',
})

function receiptTime(value: string | null | undefined) {
  const date = new Date(value ?? '')
  return Number.isNaN(date.getTime()) ? '—' : moscowTime.format(date) + ' МСК'
}

const states = {
  PASSED: 'Совпадает',
  FAILED: 'Ошибка',
  UNAVAILABLE: 'Нет данных',
  DISABLED: 'Отключено',
}

function comparison(field: ReceiptField, value: string | null) {
  if (!value) return '—'
  if (field.label === 'Сумма' && Number.isFinite(Number(value))) return formatRub(Number(value))
  if (field.label === 'Телефон') return formatPhone(value)
  return value
}

type Props = { details: WithdrawalDetails; onOpen: (check: EmailReceiptCheck) => void }

function ReceiptEntry({
  check,
  onOpen,
  first,
}: {
  check: EmailReceiptCheck
  onOpen: Props['onOpen']
  first: boolean
}) {
  const [expanded, setExpanded] = useState(first)
  const fields = check.fields ?? []
  const valid = check.verificationStatus === 'VERIFIED'
  const errors = fields.filter((field) => field.state === 'FAILED' || field.state === 'UNAVAILABLE')
  return (
    <article className="receipt-check">
      <button
        type="button"
        className="receipt-toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <span className="receipt-line">
          <strong>
            {check.parsedAmountRub == null ? 'Письмо' : formatRub(check.parsedAmountRub)}
          </strong>
          <Badge
            tone={valid ? 'success' : check.verificationStatus === 'FAILED' ? 'danger' : 'warning'}
          >
            {check.released
              ? 'USDT отпущены'
              : check.partialPayment
                ? 'Частичная оплата'
                : valid
                  ? 'Проверен'
                  : errors.length
                    ? 'Ошибок · ' + errors.length
                    : check.verificationStatus === 'FAILED'
                      ? 'Не прошёл'
                      : 'Найден'}
          </Badge>
          <ChevronDown size={16} aria-hidden="true" />
        </span>
        <span>Банк · {check.parsedStatus || 'Статус неизвестен'}</span>
        <span>Получено · {receiptTime(check.emailReceivedAt ?? check.createdAt)}</span>
        {check.bybitOrderId && <span>Ордер · {check.bybitOrderId}</span>}
      </button>
      {expanded && (
        <>
          {fields.length ? (
            <table className="receipt-table">
              <thead>
                <tr>
                  <th>Проверка</th>
                  <th>Ожидалось</th>
                  <th>Получено</th>
                </tr>
              </thead>
              <tbody>
                {fields.map((field) => (
                  <tr key={field.label} data-state={field.state}>
                    <th scope="row">
                      {field.label}
                      <small>{states[field.state]}</small>
                    </th>
                    <td>{comparison(field, field.expected)}</td>
                    <td>
                      {comparison(field, field.actual)}
                      {field.reason && <small>{field.reason}</small>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <>
              <div className="receipt-check__grid">
                <div>
                  <span>Получатель</span>
                  <strong>{check.parsedRecipientName || '—'}</strong>
                </div>
                <div>
                  <span>Банк</span>
                  <strong>{check.parsedRecipientBank || '—'}</strong>
                </div>
                <div>
                  <span>Телефон</span>
                  <strong>
                    {check.parsedRecipientPhone ? formatPhone(check.parsedRecipientPhone) : '—'}
                  </strong>
                </div>
                {check.parsedRecipientCard && (
                  <div>
                    <span>Карта</span>
                    <strong>{check.parsedRecipientCard}</strong>
                  </div>
                )}
              </div>
              {check.verificationError && (
                <div className="receipt-check__error">{check.verificationError}</div>
              )}
            </>
          )}
          {check.pdfAvailable && (
            <button className="receipt-document" type="button" onClick={() => onOpen(check)}>
              <span className="receipt-document__icon">
                <FileText size={18} />
              </span>
              <span>
                <strong>Открыть PDF</strong>
                <small>{check.pdfFilename}</small>
              </span>
            </button>
          )}
        </>
      )}
    </article>
  )
}

export function ReceiptHistory({ details, onOpen }: Props) {
  const { receiptChecks, receiptAddress, bybitOrderCreatedAt, withdrawal } = details
  const partial = receiptChecks.some(
    (c) => c.bybitOrderId === withdrawal.bybitOrderId && c.partialPayment,
  )
  return (
    <Card
      title="Проверка оплаты"
      description={'Проверок · ' + receiptChecks.length}
      icon={<FileCheck2 size={17} />}
    >
      {(receiptAddress || bybitOrderCreatedAt) && (
        <div className="receipt-route">
          {receiptAddress && <CopyValue value={receiptAddress}>{receiptAddress}</CopyValue>}
          {bybitOrderCreatedAt && <span>Ордер открыт · {receiptTime(bybitOrderCreatedAt)}</span>}
        </div>
      )}
      {partial && withdrawal.status === 'PAYMENT_VERIFICATION' && (
        <div className="receipt-review" role="status">
          Частичная оплата. Проверьте все чеки вручную. Автоматический отпуск отключён.
        </div>
      )}
      {receiptChecks.length === 0 ? (
        <EmptyState
          title="Проверок пока нет"
          description="Здесь появятся результаты проверки писем."
          icon={<Mail size={21} />}
        />
      ) : (
        <div className="receipt-list">
          {receiptChecks.map((check, index) => (
            <ReceiptEntry key={check.id} check={check} onOpen={onOpen} first={index === 0} />
          ))}
        </div>
      )}
    </Card>
  )
}
