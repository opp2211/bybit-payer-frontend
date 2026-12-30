import { fundingText } from '@/entities/withdrawal/model/funding'
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  CircleDot,
  CreditCard,
  ExternalLink,
  FileText,
  Hash,
  ImageIcon,
  Landmark,
  MessageSquareText,
  Phone,
  ReceiptText,
  Send,
  TriangleAlert,
  Unlock,
  UserRound,
  Video,
  WalletCards,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'

import { BybitOrderLink } from '@/entities/bybit-order/ui/BybitOrderLink'
import {
  getWithdrawalAmountCopyValue,
  getWithdrawalAmountText,
} from '@/entities/withdrawal/lib/amounts'
import { withdrawalApi } from '@/entities/withdrawal/api/withdrawal-api'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { withdrawalKeys, useWithdrawalDetailsQuery } from '@/entities/withdrawal/model/queries'
import {
  getEffectiveWithdrawalMethod,
  getPayerBankTypeTitle,
  getTransferPartyTitle,
  getWithdrawalMethodTitle,
  type ChatMessageLog,
  type EmailReceiptCheck,
  type Withdrawal,
  type WithdrawalEvent,
} from '@/entities/withdrawal/model/types'
import { OrderAmounts } from '@/entities/withdrawal/ui/OrderAmounts'
import { WithdrawalStatusBadge } from '@/entities/withdrawal/ui/WithdrawalStatusBadge'
import { useCancelWithdrawal } from '@/features/cancel-withdrawal/model/useCancelWithdrawal'
import { useMarkWithdrawalSeen } from '@/features/mark-withdrawal-seen/model/useMarkWithdrawalSeen'
import { useReleaseWithdrawal } from '@/features/release-withdrawal/model/useReleaseWithdrawal'
import { useSendChatMessage } from '@/features/send-chat-message/model/useSendChatMessage'
import { useWorkspace } from '@/features/workspace/model/useWorkspace'
import { getErrorMessage } from '@/shared/lib/errors'
import {
  formatAccountNumber,
  formatCardNumber,
  formatDateTime,
  formatPhone,
  formatRub,
} from '@/shared/lib/formatters'
import { ReceiptHistory } from './ReceiptHistory'
import { Badge } from '@/shared/ui/Badge'
import { Button } from '@/shared/ui/Button'
import { Card } from '@/shared/ui/Card'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { CopyValue } from '@/shared/ui/CopyValue'
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/QueryState'

const PUBLIC_ID_PATTERN = /^[0-9a-f]{7}$/i

const EVENT_TITLES: Record<string, string> = {
  WITHDRAWAL_CREATED: 'Заявка создана',
  WITHDRAWAL_WAITING_FOR_FUNDS: 'Заявка ожидает пополнения',
  WITHDRAWAL_QUEUED: 'Заявка поставлена в очередь',
  WITHDRAWAL_PUBLISHED: 'Сумма опубликована в объявлении',
  ADVERTISEMENT_UPDATED: 'Объявление Bybit обновлено',
  WITHDRAWAL_REMOVED_FROM_AD: 'Сумма убрана из объявления',
  ORDER_FOUND: 'Ордер Bybit найден',
  ORDER_CANCELLED: 'Ордер Bybit отменён',
  ORDER_COMPLETED_EXTERNALLY: 'Ордер завершён на стороне Bybit',
  WITHDRAWAL_RETURNED_TO_WORK: 'Заявка возвращена в работу',
  REQUISITES_REQUESTED: 'Оператор запросил отправку реквизитов',
  REQUISITES_SENT: 'Реквизиты отправлены в чат',
  CHAT_MESSAGE_SENT: 'Оператор отправил сообщение',
  ORDER_PAID: 'Покупатель отметил оплату',
  MAIL_CHECK_STARTED: 'Начата проверка почты',
  EMAIL_FOUND: 'Письмо с чеком найдено',
  PDF_FOUND: 'PDF-чек найден',
  PDF_PARSED: 'Данные PDF-чека распознаны',
  VERIFICATION_SUCCEEDED: 'Чек успешно проверен',
  VERIFICATION_FAILED: 'Проверка чека не пройдена',
  RELEASE_PENDING: 'Выполняется отпуск USDT',
  RELEASE_SUCCEEDED: 'USDT успешно отпущены',
  RELEASE_FAILED: 'Не удалось отпустить USDT',
  MANUAL_RELEASE_SUCCEEDED: 'USDT отпущены вручную',
  ATTENTION_REQUIRED: 'Требуется внимание оператора',
  COMPLETION_SEEN: 'Завершение подтверждено оператором',
  BYBIT_API_ERROR: 'Ошибка Bybit API',
  IMAPS_ERROR: 'Ошибка получения почты',
  PDF_PARSER_ERROR: 'Ошибка чтения PDF-чека',
  WITHDRAWAL_CANCELLED: 'Заявка отменена',
  SYSTEM_RESYNC: 'Система синхронизирована',
}

function DetailRow({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) {
  return (
    <div className="detail-row">
      <span className="detail-row__icon">{icon}</span>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </div>
  )
}

function ChatMessageItem({ message }: { message: ChatMessageLog }) {
  if (message.senderType === 'SYSTEM') {
    return (
      <div className="chat-system-message">
        <span>{message.content.text || 'Системное сообщение Bybit'}</span>
        <small>{formatDateTime(message.createdAt, true)}</small>
      </div>
    )
  }

  const tone =
    message.senderType === 'USER' || message.senderType === 'BOT'
      ? 'outgoing'
      : message.senderType === 'SUPPORT'
        ? 'support'
        : 'incoming'

  return (
    <article className={`chat-message chat-message--${tone}`}>
      <div className="chat-message__author">
        <strong>{message.authorName}</strong>
        <span>{formatDateTime(message.createdAt, true)}</span>
      </div>
      <ChatMessageBody message={message} />
    </article>
  )
}

function ChatMessageBody({ message }: { message: ChatMessageLog }) {
  const { content } = message

  if (content.type === 'TEXT') {
    return <p>{content.text}</p>
  }

  if (content.type === 'IMAGE') {
    return content.url ? (
      <a
        className="chat-image"
        href={content.url}
        target="_blank"
        rel="noreferrer"
        aria-label={content.fileName || 'Открыть изображение'}
      >
        <img src={content.url} alt={content.fileName || 'Изображение из чата'} loading="lazy" />
      </a>
    ) : (
      <AttachmentFallback icon={<ImageIcon size={16} />} title="Изображение недоступно" />
    )
  }

  if (content.type === 'VIDEO') {
    return content.url ? (
      <video className="chat-video" src={content.url} controls preload="metadata" />
    ) : (
      <AttachmentFallback icon={<Video size={16} />} title="Видео недоступно" />
    )
  }

  if (content.type === 'PDF') {
    return (
      <AttachmentLink
        href={content.url}
        icon={<FileText size={16} />}
        title={content.fileName || 'PDF-файл'}
      />
    )
  }

  return content.url ? (
    <AttachmentLink
      href={content.url}
      icon={<FileText size={16} />}
      title={content.fileName || 'Файл'}
    />
  ) : (
    <p>{content.text || 'Неподдерживаемое сообщение'}</p>
  )
}

function AttachmentLink({
  href,
  icon,
  title,
}: {
  href: string | null
  icon: ReactNode
  title: string
}) {
  if (!href) {
    return <AttachmentFallback icon={icon} title={`${title} недоступен`} />
  }

  return (
    <a className="chat-attachment" href={href} target="_blank" rel="noreferrer">
      <span className="chat-attachment__icon">{icon}</span>
      <span>
        <strong>{title}</strong>
        <small>Открыть файл</small>
      </span>
      <ExternalLink size={14} />
    </a>
  )
}

function AttachmentFallback({ icon, title }: { icon: ReactNode; title: string }) {
  return (
    <div className="chat-attachment chat-attachment--missing">
      <span className="chat-attachment__icon">{icon}</span>
      <span>
        <strong>{title}</strong>
        <small>Ссылка отсутствует</small>
      </span>
    </div>
  )
}

function WithdrawalSummary({
  withdrawal,
  bybitCounterpartyVerifiedName,
}: {
  withdrawal: Withdrawal
  bybitCounterpartyVerifiedName: string | null
}) {
  const withdrawalMethod = getEffectiveWithdrawalMethod(withdrawal.withdrawalMethod)

  return (
    <Card title="Данные заявки" icon={<ReceiptText size={17} />}>
      <div className="details-list">
        {withdrawal.recipientName && (
          <DetailRow
            icon={<UserRound size={16} />}
            label="Получатель"
            value={withdrawal.recipientName}
          />
        )}
        <DetailRow
          icon={<Landmark size={16} />}
          label="Банк отправителя"
          value={getPayerBankTypeTitle(withdrawal.payerBankType)}
        />
        <DetailRow
          icon={<CreditCard size={16} />}
          label="Метод вывода"
          value={getWithdrawalMethodTitle(withdrawalMethod)}
        />
        <DetailRow
          icon={<UserRound size={16} />}
          label="Перевод"
          value={getTransferPartyTitle(withdrawal.thirdPartyTransfer)}
        />
        {withdrawalMethod === 'SBP' && (
          <>
            {withdrawal.recipientPhone && (
              <DetailRow
                icon={<Phone size={16} />}
                label="Телефон"
                value={formatPhone(withdrawal.recipientPhone)}
              />
            )}
            {withdrawal.recipientBankTitle && (
              <DetailRow
                icon={<Landmark size={16} />}
                label="Банк получателя"
                value={withdrawal.recipientBankTitle}
              />
            )}
          </>
        )}
        {withdrawalMethod === 'CARD_NUMBER' && withdrawal.recipientCardNumber && (
          <>
            <DetailRow
              icon={<CreditCard size={16} />}
              label="Номер карты"
              value={
                <CopyValue
                  value={withdrawal.recipientCardNumber}
                  successMessage="Номер карты скопирован"
                >
                  {formatCardNumber(withdrawal.recipientCardNumber)}
                </CopyValue>
              }
            />
            <DetailRow
              icon={<Landmark size={16} />}
              label="Карта Т-банка"
              value={withdrawal.recipientCardTbank ? 'Да' : 'Нет'}
            />
          </>
        )}
        {withdrawalMethod === 'ACCOUNT_NUMBER' && withdrawal.recipientAccountNumber && (
          <DetailRow
            icon={<Hash size={16} />}
            label="Номер счета"
            value={
              <CopyValue
                value={withdrawal.recipientAccountNumber}
                successMessage="Номер счета скопирован"
              >
                {formatAccountNumber(withdrawal.recipientAccountNumber)}
              </CopyValue>
            }
          />
        )}
        <DetailRow
          icon={<WalletCards size={16} />}
          label="Bybit order ID"
          value={
            withdrawal.bybitOrderId ? (
              <BybitOrderLink orderId={withdrawal.bybitOrderId} />
            ) : (
              'Не назначен'
            )
          }
        />
        {withdrawal.bybitOrderId && (
          <DetailRow
            icon={<UserRound size={16} />}
            label="Верифицированное имя контрагента"
            value={bybitCounterpartyVerifiedName || 'Не предоставлено Bybit'}
          />
        )}
        {withdrawal.createdByUsername && (
          <DetailRow
            icon={<UserRound size={16} />}
            label="Создал"
            value={withdrawal.createdByUsername}
          />
        )}
        {withdrawal.bybitOrderAmountRub != null && (
          <DetailRow
            icon={<ReceiptText size={16} />}
            label="Сумма ордера в рублях"
            value={
              <CopyValue
                value={String(withdrawal.bybitOrderAmountRub)}
                successMessage="Сумма ордера скопирована"
              >
                {formatRub(withdrawal.bybitOrderAmountRub)}
              </CopyValue>
            }
          />
        )}
      </div>

      <div className="details-amounts">
        <OrderAmounts withdrawal={withdrawal} />
      </div>

      <div className="details-meta">
        <div>
          <span>Создана</span>
          <strong>{formatDateTime(withdrawal.createdAt, true)}</strong>
        </div>
        <div>
          <span>Опубликована</span>
          <strong>{formatDateTime(withdrawal.publishedAt, true)}</strong>
        </div>
        <div>
          <span>Оплата</span>
          <strong>{formatDateTime(withdrawal.paidAt, true)}</strong>
        </div>
        <div>
          <span>Завершена</span>
          <strong>{formatDateTime(withdrawal.completedAt, true)}</strong>
        </div>
      </div>

      {withdrawal.status === 'WAITING_FOR_FUNDS' && (
        <div className="details-alert">
          <CircleDot size={17} />
          <div>
            <strong>{fundingText(withdrawal)}</strong>
            <span>Когда средств хватит, заявка автоматически вернётся в работу.</span>
          </div>
        </div>
      )}
      {withdrawal.queuePosition && (
        <div className="details-queue">
          <CircleDot size={15} />
          Позиция в очереди: <strong>№ {withdrawal.queuePosition}</strong>
        </div>
      )}

      {(withdrawal.lastError || withdrawal.lastWarning) && (
        <div className={withdrawal.lastError ? 'details-alert is-error' : 'details-alert'}>
          <TriangleAlert size={17} />
          <div>
            <strong>{withdrawal.lastError ? 'Последняя ошибка' : 'Предупреждение'}</strong>
            <span>{withdrawal.lastError || withdrawal.lastWarning}</span>
          </div>
        </div>
      )}
    </Card>
  )
}

function EventHistory({ events }: { events: WithdrawalEvent[] }) {
  return (
    <Card
      className="history-card"
      title="История обработки"
      description={`${events.length} событий`}
      icon={<CheckCircle2 size={17} />}
    >
      {events.length === 0 ? (
        <EmptyState
          title="История пока пустая"
          description="События появятся по мере обработки заявки."
        />
      ) : (
        <ol className="event-timeline">
          {[...events]
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            .map((event, index) => (
              <li key={event.id}>
                <span className={index === 0 ? 'event-marker is-current' : 'event-marker'}>
                  <Check size={12} />
                </span>
                <div className="event-content">
                  <strong>{EVENT_TITLES[event.eventType] || 'Событие обработки'}</strong>
                  <span>
                    {formatDateTime(event.createdAt, true)}
                    {event.actorUsername ? ` · ${event.actorUsername}` : ''}
                  </span>
                  {event.payloadJson && (
                    <details>
                      <summary>Технические данные</summary>
                      <pre>{event.payloadJson}</pre>
                    </details>
                  )}
                </div>
              </li>
            ))}
        </ol>
      )}
    </Card>
  )
}

export function WithdrawalDetailsPage() {
  const params = useParams()
  const withdrawalPublicId = (params.withdrawalPublicId ?? '').toUpperCase()
  const { selectedWorkspaceId } = useWorkspace()
  const detailsQuery = useWithdrawalDetailsQuery(
    selectedWorkspaceId ?? undefined,
    withdrawalPublicId,
  )
  const cancelMutation = useCancelWithdrawal()
  const markSeenMutation = useMarkWithdrawalSeen()
  const queryClient = useQueryClient()
  const requisites = useMutation({
    mutationFn: (orderId: string) =>
      withdrawalApi.sendRequisites(selectedWorkspaceId!, withdrawalPublicId, orderId),
    onError: (error) => {
      toast.error('Не удалось подтвердить отправку реквизитов', {
        description: getErrorMessage(error),
      })
    },
    onSettled: async () => {
      if (!selectedWorkspaceId) return
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: withdrawalKeys.details(selectedWorkspaceId, withdrawalPublicId),
        }),
        queryClient.invalidateQueries({ queryKey: withdrawalKeys.active(selectedWorkspaceId) }),
      ])
    },
  })
  const releaseMutation = useReleaseWithdrawal()
  const sendMessageMutation = useSendChatMessage(selectedWorkspaceId ?? '', withdrawalPublicId)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [releaseConfirmOpen, setReleaseConfirmOpen] = useState(false)
  const [messageText, setMessageText] = useState('')
  const [openedReceipt, setOpenedReceipt] = useState<EmailReceiptCheck | null>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)

  const chatMessages = detailsQuery.data?.chatMessages ?? []
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ block: 'end' })
  }, [chatMessages.length])

  if (!selectedWorkspaceId) {
    return (
      <div className="page">
        <ErrorState
          title="Workspace не выбран"
          message="Выберите или создайте рабочее пространство перед просмотром заявки."
        />
      </div>
    )
  }

  if (!PUBLIC_ID_PATTERN.test(withdrawalPublicId)) {
    return (
      <div className="page">
        <ErrorState title="Некорректный public ID заявки" message="Проверьте адрес страницы." />
      </div>
    )
  }

  if (detailsQuery.isLoading && !detailsQuery.data) {
    return (
      <div className="page details-loading">
        <LoadingState rows={6} />
      </div>
    )
  }

  if (detailsQuery.error && !detailsQuery.data) {
    return (
      <div className="page">
        <Link className="back-link" to="/">
          <ArrowLeft size={16} /> К заявкам
        </Link>
        <Card>
          <ErrorState
            message={getErrorMessage(detailsQuery.error)}
            onRetry={() => void detailsQuery.refetch()}
          />
        </Card>
      </div>
    )
  }

  if (!detailsQuery.data) return null

  const { withdrawal, bybitCounterpartyVerifiedName, chatUnavailable, events } = detailsQuery.data
  const releaseRecipient =
    withdrawal.recipientName ||
    (withdrawal.recipientCardNumber
      ? `Карта •••• ${withdrawal.recipientCardNumber.slice(-4)}`
      : null)

  const cancel = async () => {
    try {
      await cancelMutation.mutateAsync({
        workspacePublicId: selectedWorkspaceId,
        withdrawalPublicId,
      })
      toast.success(`Заявка ${withdrawal.publicId} отменена`)
      setConfirmOpen(false)
      void detailsQuery.refetch()
    } catch (error) {
      toast.error('Отмена не подтверждена', { description: getErrorMessage(error) })
    }
  }

  const markSeen = async () => {
    try {
      await markSeenMutation.mutateAsync({
        workspacePublicId: selectedWorkspaceId,
        withdrawalPublicId,
      })
      toast.success('Просмотр завершения подтверждён')
      void detailsQuery.refetch()
    } catch (error) {
      toast.error('Не удалось подтвердить просмотр', { description: getErrorMessage(error) })
    }
  }

  const release = async () => {
    try {
      const result = await releaseMutation.mutateAsync({
        workspacePublicId: selectedWorkspaceId,
        withdrawalPublicId,
      })
      if (result.releasePending) {
        toast.info('Выполняется отпуск USDT. Статус обновится автоматически.')
      } else if (result.status === 'COMPLETED') {
        toast.success(`Ордер заявки ${withdrawal.publicId} отпущен`)
      } else {
        toast.error(result.lastError || 'Проверьте состояние ордера на Bybit')
      }
      setReleaseConfirmOpen(false)
      void detailsQuery.refetch()
    } catch (error) {
      setReleaseConfirmOpen(false)
      void detailsQuery.refetch()
      toast.error('Не удалось подтвердить отпуск. Проверьте статус ордера.', {
        description: getErrorMessage(error),
      })
    }
  }

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault()
    const message = messageText.trim()
    if (!message) return

    try {
      await sendMessageMutation.mutateAsync(message)
      setMessageText('')
      toast.success('Сообщение отправлено')
    } catch (error) {
      toast.error('Не удалось отправить сообщение', { description: getErrorMessage(error) })
    }
  }

  return (
    <>
      <div className="page withdrawal-details-page">
        <Link className="back-link" to="/">
          <ArrowLeft size={16} /> К заявкам
        </Link>

        <div className="details-hero">
          <div>
            <div className="details-hero__label">
              Заявка <span className="mono">{withdrawal.publicId}</span>
              {withdrawal.attentionRequired && (
                <Badge tone="warning">
                  <TriangleAlert size={13} /> Требует внимания
                </Badge>
              )}
            </div>
            <CopyValue
              className="details-hero__amount"
              value={getWithdrawalAmountCopyValue(withdrawal)}
              successMessage="Сумма заявки скопирована"
            >
              {getWithdrawalAmountText(withdrawal)}
            </CopyValue>
            <div className="details-hero__meta">
              <WithdrawalStatusBadge status={withdrawal.status} title={withdrawal.statusTitle} />
              <span>Создана {formatDateTime(withdrawal.createdAt)}</span>
              {withdrawal.bybitOrderId && (
                <BybitOrderLink orderId={withdrawal.bybitOrderId} compact prefix="Order " />
              )}
            </div>
          </div>

          <div className="details-hero__actions">
            {withdrawal.status === 'COMPLETED' && !withdrawal.completionSeen && (
              <Button
                variant="secondary"
                icon={<Check size={16} />}
                loading={markSeenMutation.isPending}
                onClick={() => void markSeen()}
              >
                Увидел
              </Button>
            )}
            {withdrawal.canCancel && (
              <Button
                variant="danger"
                icon={<Ban size={16} />}
                onClick={() => setConfirmOpen(true)}
              >
                Отменить заявку
              </Button>
            )}
            {withdrawal.canRelease && (
              <Button
                variant="danger"
                icon={<Unlock size={16} />}
                onClick={() => setReleaseConfirmOpen(true)}
              >
                Отпустить ордер
              </Button>
            )}
          </div>
        </div>

        <div className="details-grid">
          <div className="details-column">
            <WithdrawalSummary
              withdrawal={withdrawal}
              bybitCounterpartyVerifiedName={bybitCounterpartyVerifiedName}
            />

            <ReceiptHistory details={detailsQuery.data} onOpen={setOpenedReceipt} />
          </div>

          <div className="details-column">
            <EventHistory events={events} />
          </div>

          <div className="details-column details-column--chat">
            <Card
              className="deal-chat"
              title="Чат сделки"
              description={
                chatUnavailable
                  ? 'Чат Bybit временно недоступен'
                  : withdrawal.bybitOrderId
                    ? 'Синхронизирован с Bybit'
                    : 'Ордер не назначен'
              }
              icon={<MessageSquareText size={17} />}
            >
              <div className="deal-chat__messages">
                {chatMessages.length === 0 ? (
                  <EmptyState
                    title={
                      chatUnavailable ? 'Не удалось загрузить сообщения' : 'Сообщений пока нет'
                    }
                    description={
                      chatUnavailable
                        ? 'История обновится после восстановления связи с Bybit.'
                        : withdrawal.bybitOrderId
                          ? 'Новые сообщения появятся здесь.'
                          : 'Переписка появится после привязки Bybit-ордера.'
                    }
                  />
                ) : (
                  chatMessages.map((message) => (
                    <ChatMessageItem key={message.id} message={message} />
                  ))
                )}
                <div ref={chatEndRef} />
              </div>

              {withdrawal.status === 'WAITING_FOR_REQUISITES' && withdrawal.bybitOrderId && (
                <div className="deal-chat__requisites">
                  <Button
                    type="button"
                    icon={<CreditCard size={16} />}
                    loading={requisites.isPending}
                    disabled={!selectedWorkspaceId || requisites.isPending}
                    onClick={() => requisites.mutate(withdrawal.bybitOrderId!)}
                  >
                    Отправить реквизиты
                  </Button>
                </div>
              )}
              <form className="deal-chat__composer" onSubmit={(event) => void sendMessage(event)}>
                <textarea
                  value={messageText}
                  maxLength={1000}
                  rows={2}
                  placeholder={
                    withdrawal.bybitOrderId
                      ? 'Написать контрагенту...'
                      : 'Чат станет доступен после привязки ордера'
                  }
                  disabled={!withdrawal.bybitOrderId || sendMessageMutation.isPending}
                  onChange={(event) => setMessageText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      event.currentTarget.form?.requestSubmit()
                    }
                  }}
                />
                <Button
                  type="submit"
                  icon={<Send size={17} />}
                  loading={sendMessageMutation.isPending}
                  disabled={!withdrawal.bybitOrderId || !messageText.trim()}
                >
                  Отправить
                </Button>
              </form>
            </Card>
          </div>
        </div>
      </div>

      {openedReceipt && (
        <div
          className="pdf-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpenedReceipt(null)
          }}
        >
          <section className="pdf-modal" role="dialog" aria-modal="true" aria-label="Просмотр чека">
            <header>
              <div>
                <strong>{openedReceipt.pdfFilename || 'PDF-чек'}</strong>
                <span>{formatDateTime(openedReceipt.createdAt, true)}</span>
              </div>
              <button type="button" onClick={() => setOpenedReceipt(null)} aria-label="Закрыть">
                <X size={20} />
              </button>
            </header>
            <iframe
              title={openedReceipt.pdfFilename || 'PDF-чек'}
              src={withdrawalApi.getReceiptPdfUrl(
                selectedWorkspaceId,
                withdrawalPublicId,
                openedReceipt.id,
              )}
            />
          </section>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Отменить заявку?"
        description={
          <p>
            Если к заявке <strong>{withdrawal.publicId}</strong> уже привязан ордер Bybit, отменить
            её не получится.
          </p>
        }
        confirmLabel="Отменить заявку"
        tone="danger"
        loading={cancelMutation.isPending}
        onClose={() => setConfirmOpen(false)}
        onConfirm={cancel}
      />

      <ConfirmDialog
        open={releaseConfirmOpen && withdrawal.canRelease}
        title="Отпустить ордер?"
        description={
          <>
            <p>
              Ордер Bybit <strong>{withdrawal.bybitOrderId}</strong>
            </p>
            <p>
              Получатель выплаты — <strong>{releaseRecipient ?? '—'}</strong>
            </p>
            <p>
              Сумма — <strong>{formatRub(withdrawal.bybitOrderAmountRub)}</strong>
            </p>
            <p>
              {withdrawal.bybitOrderFeeUsdt == null
                ? 'Сумма без комиссии'
                : 'К списанию с комиссией'}{' '}
              —{' '}
              <strong>
                {withdrawal.bybitOrderTotalUsdt == null
                  ? 'нет данных'
                  : `${withdrawal.bybitOrderTotalUsdt.toLocaleString('ru-RU', { maximumFractionDigits: 8 })} USDT`}
              </strong>
            </p>
            <p>Подтверждайте отпуск только после проверки оплаты.</p>
          </>
        }
        cancelLabel="Назад"
        confirmLabel="Отпустить USDT"
        tone="danger"
        loading={releaseMutation.isPending}
        onClose={() => setReleaseConfirmOpen(false)}
        onConfirm={release}
      />
    </>
  )
}
