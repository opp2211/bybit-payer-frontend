export type AdminBankPayload = {
  code: string
  title: string
  sendTitle: string | null
  receiptTitle: string | null
  enabled: boolean
  sortOrder: number
}

export type AdminBank = AdminBankPayload & {
  id: number
}
