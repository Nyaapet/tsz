/** 一次编辑真正动过的那一段（旧坐标），由公共前缀 + 公共后缀圈出来。 */
export function editWindow(
  before: readonly string[],
  after: readonly string[],
  caretAfterEdit?: number
): { prefix: number; changedEnd: number; delta: number } {
  let prefix = 0;
  while (
    prefix < before.length &&
    prefix < after.length &&
    before[prefix] === after[prefix]
  ) {
    prefix += 1;
  }

  // 如 “had had” 删除首词时，相同前缀可能超过真实编辑点。光标按新文本码点计，
  // 只有光标后整段确为未变后缀，才用它消除插入或删除位置的歧义。
  if (caretAfterEdit !== undefined) {
    const oldCaret = before.length - (after.length - caretAfterEdit);
    const boundary = Math.min(caretAfterEdit, oldCaret);
    if (
      boundary >= 0 &&
      boundary < prefix &&
      before.slice(oldCaret).join("") === after.slice(caretAfterEdit).join("")
    )
      prefix = boundary;
  }
  let suffix = 0;
  while (
    suffix < before.length - prefix &&
    suffix < after.length - prefix &&
    before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
  ) {
    suffix += 1;
  }

  return {
    prefix,
    changedEnd: before.length - suffix,
    delta: after.length - before.length
  };
}
