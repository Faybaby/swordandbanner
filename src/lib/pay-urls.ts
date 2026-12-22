import { sitePath } from "./config";

export const payrollGuide = sitePath("/guides/troop-pay-payroll-reserve/");
export const ledgerUrl = payrollGuide + "#ledger";
export const payArtStyle = `--items:url(${sitePath("/images/pay-items.png")});--ranks:url(${sitePath("/images/pay-ranks.png")})`;
