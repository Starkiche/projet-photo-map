export enum USER_STATUS {
  ACTIVE = 'active',
  INACTIVE = 'inactive'
}

export type IUserStatus = USER_STATUS.ACTIVE | USER_STATUS.INACTIVE
