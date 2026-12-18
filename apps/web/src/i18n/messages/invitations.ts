import { defineWebMessages } from "../catalog";
export const webInvitations = /* @__PURE__ */ defineWebMessages(
  "webInvitations",
  {
    invitation_link_copied: [
      "邀请链接已复制",
      "邀請連結已複製",
      "Invitation link copied"
    ],
    could_not_copy_copy_your_invitation_code_and_ask_your_friend_to_enter_it: [
      "复制失败，请手动复制邀请码，让好友在注册时填写。",
      "複製失敗，請複製邀請碼並讓好友在註冊時填寫。",
      "Could not copy. Copy your invitation code and ask your friend to enter it when registering."
    ],
    back_to_account: ["返回个人中心", "返回個人中心", "Back to account"],
    account: ["个人中心", "個人中心", "Account"],
    invite_friends: ["邀请好友", "邀請好友", "Invite friends"],
    refresh: ["刷新", "重新整理", "Refresh"],
    my_invitations: ["我的邀请", "我的邀請", "My invitations"],
    could_not_load_invitations_or_the_feature_is_unavailable_reload_and_try: [
      "邀请信息加载失败或功能暂不可用，请刷新重试。",
      "邀請資訊載入失敗或功能暫不可用，請重新整理重試。",
      "Could not load invitations, or the feature is unavailable. Reload and try again."
    ],
    loading_invitations: [
      "正在读取邀请信息…",
      "正在讀取邀請資訊…",
      "Loading invitations…"
    ],
    my_invitation_code: ["我的邀请码", "我的邀請碼", "My invitation code"],
    copy_invitation_link: [
      "复制邀请链接",
      "複製邀請連結",
      "Copy invitation link"
    ],
    generating: ["正在生成…", "正在生成…", "Generating…"],
    generate_my_invitation_code: [
      "生成邀请码",
      "生成邀請碼",
      "Generate my invitation code"
    ],
    the_result_is_unconfirmed_try_again_repeated_requests_return_the_same_in: [
      "未能确认生成结果，请重试。重试不会生成新码。",
      "邀請碼生成結果未確認，請重試；重複操作會返回同一個邀請碼。",
      "The result is unconfirmed. Try again; repeated requests return the same invitation code."
    ],
    copy_code: ["复制邀请码", "複製邀請碼", "Copy invitation code"],
    code_copied: ["邀请码已复制", "邀請碼已複製", "Invitation code copied"],
    rules: ["邀请规则", "邀請規則", "Invitation rules"],
    reward: ["邀请奖励", "邀請獎勵", "Referral reward"],
    qualify: [
      "好友通过邀请码注册并绑定手机，首次学习达标后发放。",
      "好友以邀請碼註冊並綁定手機，首次學習達標後發放。",
      "Your friend must register with the code, link a phone and reach the learning goal for the first time."
    ],
    registration: [
      "注册前可修改或清空邀请码，注册后不能补填或更改。已有账号登录不计入邀请。",
      "註冊前可修改或清空邀請碼，註冊後不能補填或更改。已有帳號登入不計入邀請。",
      "The code can only be changed or removed before registration. Existing accounts do not qualify."
    ],
    threshold: [
      "学习达标需完成每日任务，当天累计完成 10 道不同题目。",
      "學習達標需完成每日任務，當天累計完成 10 道不同題目。",
      "Complete daily tasks and answer 10 distinct questions in one day."
    ],
    once: [
      "每位好友仅奖励一次。受邀者没有额外邀请奖励，仍可领取每日登录和学习奖励。",
      "每位好友僅獎勵一次。受邀者沒有額外邀請獎勵，仍可領取每日登入和學習獎勵。",
      "One reward per friend. Friends receive no referral bonus but remain eligible for daily login and learning rewards."
    ],
    rewards_off: [
      "邀请奖励暂未开启。仍可邀请好友，邀请关系会保留，本次不发奖也不补发。",
      "邀請獎勵暫未開啟。仍可邀請好友，邀請關係會保留，本次不發獎也不補發。",
      "Invitations are recorded. Rewards are off and will not be issued later."
    ],
    unavailable: [
      "当前账号无法收取奖励。注册或达标时无法收奖，之后不补发。",
      "目前帳號無法收取獎勵。註冊或達標時無法收獎，之後不補發。",
      "Your account cannot receive rewards. Rewards missed at registration or qualification will not be issued later."
    ],
    pending: ["待达标", "待達標", "Pending"],
    pending_help: [
      "：好友需绑定手机号并首次学习达标",
      "：好友需綁定手機號並首次學習達標",
      " – requires a linked phone and first learning goal"
    ],
    invitation_history: ["邀请记录", "邀請記錄", "Invitation history"],
    could_not_load_invitation_history_reload_and_try_again: [
      "邀请记录加载失败，请刷新重试。",
      "邀請記錄載入失敗，請重新整理重試。",
      "Could not load invitation history. Reload and try again."
    ],
    loading_invitation_history: [
      "正在读取邀请记录…",
      "正在讀取邀請記錄…",
      "Loading invitation history…"
    ],
    no_invitations_yet: ["暂无邀请记录", "暫無邀請記錄", "No invitations yet"],
    deleted_user: ["已注销用户", "已註銷使用者", "Deleted user"],
    issued_v0: ["已发放 {{v0}}", "已發放 {{v0}}", "Issued {{v0}}"],
    unpaid_rewards_are_disabled: [
      "未发放：奖励未开启",
      "未發放：獎勵未開啟",
      "Unpaid: rewards are disabled"
    ],
    unpaid_the_inviter_cannot_receive_rewards: [
      "未发放：邀请人账户不可收奖",
      "未發放：邀請人賬戶不可收獎",
      "Unpaid: the inviter cannot receive rewards"
    ],
    view_balance_and_transactions: [
      "查看天生币流水",
      "檢視天生币餘額與流水",
      "View 天生币 balance and transactions"
    ]
  } as const,
  {},
  {}
);
