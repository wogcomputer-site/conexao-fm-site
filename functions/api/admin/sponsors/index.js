import { json, sameOrigin } from "../../../_lib/http.js";
import { requirePermission } from "../../../_lib/admin.js";
const TIERS=["gold","silver","bronze","presenter"];
const STATUSES=["prospect","active","paused","expired"];
const clean=(value,max=500)=>String(value??"").trim().slice(0,max);\n if(name.length<2||!validLogo(logo)||!TIERS.includes(tier)||!STATUSES.includes(status)||value===null||!Number.isInteger(order)||order<0||order>9999)return json({ok:false,error:"Confira nome, URL segura da logomarca, cota, situação, valor e ordem."},400);