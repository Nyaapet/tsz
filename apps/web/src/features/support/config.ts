// 只填写可公开的资料，修改后重新构建 Web。二维码放在 public 下，qr 填以 / 开头的路径。
export interface Contact {
  phone?: string;
  hours?: string;
  qr?: string;
  group?: string;
}
export const contact: Contact = { phone: "", hours: "", qr: "", group: "" };

// 正文用纯文本，保留换行。标题可选。
export const documents = {
  terms: { title: "", body: "" },
  privacy: { title: "", body: "" }
};
