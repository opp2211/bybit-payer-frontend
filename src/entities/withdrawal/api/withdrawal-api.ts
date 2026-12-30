import type {
  CreateWithdrawalRequest,
  SendChatMessageRequest,
  Withdrawal,
  WithdrawalAdvertisementPreview,
  WithdrawalDetails,
  WithdrawalSoundEvent,
} from '@/entities/withdrawal/model/types'
import { apiRequest } from '@/shared/api/api-client'
import { API_BASE_URL } from '@/shared/config/env'

export const withdrawalApi = {
  getActive: (workspacePublicId: string) =>
    apiRequest<Withdrawal[]>(`/api/workspaces/${workspacePublicId}/withdrawals/active`),
  getCompleted: (workspacePublicId: string) =>
    apiRequest<Withdrawal[]>(`/api/workspaces/${workspacePublicId}/withdrawals/completed`),
  getSoundEvents: (workspacePublicId: string, signal: AbortSignal) =>
    apiRequest<WithdrawalSoundEvent[]>(
      `/api/workspaces/${workspacePublicId}/withdrawals/sound-events`,
      { signal },
    ),
  getUpdatesUrl: (workspacePublicId: string, chatPublicId: string | null) => {
    const url = `${API_BASE_URL}/api/workspaces/${encodeURIComponent(workspacePublicId)}/withdrawals/updates`
    return chatPublicId ? `${url}?chat=${encodeURIComponent(chatPublicId)}` : url
  },
  getDetails: (workspacePublicId: string, withdrawalPublicId: string, signal: AbortSignal) =>
    apiRequest<WithdrawalDetails>(
      `/api/workspaces/${workspacePublicId}/withdrawals/${withdrawalPublicId}`,
      { signal },
    ),
  create: (workspacePublicId: string, payload: CreateWithdrawalRequest) =>
    apiRequest<Withdrawal>(`/api/workspaces/${workspacePublicId}/withdrawals`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  previewAdvertisement: (workspacePublicId: string, payload: CreateWithdrawalRequest) =>
    apiRequest<WithdrawalAdvertisementPreview>(
      `/api/workspaces/${workspacePublicId}/withdrawals/preview`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
  cancel: (workspacePublicId: string, withdrawalPublicId: string) =>
    apiRequest<Withdrawal>(
      `/api/workspaces/${workspacePublicId}/withdrawals/${withdrawalPublicId}`,
      {
        method: 'DELETE',
      },
    ),
  markSeen: (workspacePublicId: string, withdrawalPublicId: string) =>
    apiRequest<Withdrawal>(
      `/api/workspaces/${workspacePublicId}/withdrawals/${withdrawalPublicId}/mark-seen`,
      {
        method: 'POST',
      },
    ),
  release: (workspacePublicId: string, withdrawalPublicId: string) =>
    apiRequest<Withdrawal>(
      `/api/workspaces/${workspacePublicId}/withdrawals/${withdrawalPublicId}/release`,
      {
        method: 'POST',
      },
    ),
  sendRequisites: (workspacePublicId: string, withdrawalPublicId: string, bybitOrderId: string) =>
    apiRequest<void>(
      `/api/workspaces/${workspacePublicId}/withdrawals/${withdrawalPublicId}/requisites`,
      {
        method: 'POST',
        body: JSON.stringify({ bybitOrderId }),
      },
    ),
  sendChatMessage: (workspacePublicId: string, withdrawalPublicId: string, message: string) =>
    apiRequest<void>(
      `/api/workspaces/${workspacePublicId}/withdrawals/${withdrawalPublicId}/chat/messages`,
      {
        method: 'POST',
        body: JSON.stringify({ message } satisfies SendChatMessageRequest),
      },
    ),
  getReceiptPdfUrl: (workspacePublicId: string, withdrawalPublicId: string, receiptId: number) =>
    `${API_BASE_URL}/api/workspaces/${workspacePublicId}/withdrawals/${withdrawalPublicId}/receipts/${receiptId}/pdf`,
}
