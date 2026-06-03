export interface PortInfo {
  readonly port: number;
  readonly pid: number;
  readonly processName: string;
  readonly protocol: 'TCP' | 'UDP';
  readonly state: string;
  readonly alias?: string;
}

export interface PortAlias {
  readonly port: number;
  readonly alias: string;
  readonly createdAt: string;
}

export interface KillResult {
  readonly port: number;
  readonly pid: number;
  readonly success: boolean;
  readonly error?: string;
}

export interface CheckResult {
  readonly port: number;
  readonly occupied: boolean;
  readonly portInfo?: PortInfo;
}

export type OutputFormat = 'table' | 'json' | 'csv';
