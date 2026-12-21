export type ContractParam = {
  name: string
  type: string
  components?: ContractParam[]
}

export type ContractFunction = {
  name: string
  signature: string
  selector: string
  stateMutability: 'view' | 'pure' | 'payable' | 'nonpayable'
  inputs: ContractParam[]
  outputs: ContractParam[]
}

export type ContractInfo = {
  functions: ContractFunction[]
  source: string | null
  link: string | null
  implementation?: string
  fallback: boolean
}

export type ContractValue = string | ContractValue[]
