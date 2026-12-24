import { useMutation, useQueryClient } from '@tanstack/react-query'

import { ApiError } from '@/shared/api/api-client'
import { withdrawalApi } from '@/entities/withdrawal/api/withdrawal-api'
import { withdrawalKeys } from '@/entities/withdrawal/model/queries'
import type { Withdrawal } from '@/entities/withdrawal/model/types'
import { systemKeys } from '@/entities/system/model/queries'

export type WithdrawalActionVariables = {
  workspacePublicId: string
  withdrawalPublicId: string
}

export function useCancelWithdrawal() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ workspacePublicId, withdrawalPublicId }: WithdrawalActionVariables) => {
      try {
        return await withdrawalApi.cancel(workspacePublicId, withdrawalPublicId)
      } catch (error) {
        if (
          error instanceof ApiError &&
          error.status >= 400 &&
          error.status < 500 &&
          error.status !== 408
        )
          throw error
        // Повторно не отправляем DELETE, запрашиваем сохранённый результат.
        const details = await withdrawalApi.getDetails(
          workspacePublicId,
          withdrawalPublicId,
          AbortSignal.timeout(10000),
        )
        if (details.withdrawal.status === 'CANCELLED') return details.withdrawal
        if (details.withdrawal.bybitOrderId)
          throw new Error('К заявке уже привязан ордер Bybit', { cause: error })
        throw error
      }
    },
    onSettled: (_, __, { workspacePublicId, withdrawalPublicId }) => {
      void queryClient.invalidateQueries({ queryKey: withdrawalKeys.active(workspacePublicId) })
      void queryClient.invalidateQueries({
        queryKey: withdrawalKeys.details(workspacePublicId, withdrawalPublicId),
      })
    },
    onSuccess: (cancelled, { workspacePublicId, withdrawalPublicId }) => {
      queryClient.setQueryData<Withdrawal[]>(
        withdrawalKeys.active(workspacePublicId),
        (current = []) => current.filter((item) => item.id !== cancelled.id),
      )
      queryClient.setQueryData(
        withdrawalKeys.details(workspacePublicId, withdrawalPublicId),
        (current) =>
          current && typeof current === 'object' ? { ...current, withdrawal: cancelled } : current,
      )
      void queryClient.invalidateQueries({ queryKey: systemKeys.status(workspacePublicId) })
    },
  })
}
