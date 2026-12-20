// 与服务端 chars().count() 一致，避免截断代理对。
export function limitWordlistSearch(value: string) {
  return Array.from(value).slice(0, 100).join("");
}

// 目录接口先转小写再按码点限长。例如 İ 会展开为两个码点，输入框仍保留原大小写。
export function limitLibrarySearch(value: string) {
  let remaining = 100;
  let result = "";
  for (const char of value) {
    remaining -= Array.from(char.toLowerCase()).length;
    if (remaining < 0) break;
    result += char;
  }
  return result;
}
