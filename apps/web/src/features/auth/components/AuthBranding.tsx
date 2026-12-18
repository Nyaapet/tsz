import { useWebText } from "@/i18n/client";
import { webAuthAccess } from "@/i18n/messages/auth/access";
export function AuthBranding() {
  const uiText = useWebText(webAuthAccess);
  return (
    <section className="hidden max-w-[470px] lg:block">
      <h2 className="text-[clamp(42px,4.3vw,60px)] font-bold leading-tight tracking-tight text-foreground">
        {uiText("webAuthAccess:remember_what")}
        <br />
        <span className="text-primary">
          {uiText("webAuthAccess:you_have_learnt")}
        </span>
      </h2>
      <p className="mt-4 font-medium tracking-[0.18em] text-foreground-muted">
        {uiText(
          "webAuthAccess:memory_based_learning_for_students_and_teachers"
        )}
      </p>
      <svg
        aria-hidden="true"
        className="mt-9 mb-2 w-full text-primary"
        viewBox="0 0 460 204"
        fill="none"
      >
        <defs>
          <linearGradient id="auth-curve" x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".24" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M12 44H448M12 100H448M12 156H448M112 44V156M247 44V156M405 44V156"
          stroke="currentColor"
          opacity=".2"
          strokeDasharray="4 5"
        />
        <path
          d="M12 45Q66 151 448 156"
          stroke="currentColor"
          strokeWidth="2"
          opacity=".35"
          strokeDasharray="5 6"
        />
        <path
          d="M12 45Q43 106 104 121Q112 123 112 111V44Q165 93 239 99Q247 100 247 91V44Q300 72 397 75Q405 75 405 67V44L448 51V166H12"
          fill="url(#auth-curve)"
        />
        <path
          d="M12 45Q43 106 104 121Q112 123 112 111V44Q165 93 239 99Q247 100 247 91V44Q300 72 397 75Q405 75 405 67V44L448 51"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <g fill="var(--color-surface)" stroke="currentColor" strokeWidth="3">
          <circle cx="12" cy="45" r="5" />
          <circle cx="112" cy="44" r="5" />
          <circle cx="247" cy="44" r="5" />
          <circle cx="405" cy="44" r="5" />
        </g>
        <g fill="currentColor" fontSize="12">
          <text x="0" y="23">
            {uiText("webAuthAccess:learn")}
          </text>
          <text x="87" y="23">
            {uiText("webAuthAccess:first_review")}
          </text>
          <text x="222" y="23">
            {uiText("webAuthAccess:review_again")}
          </text>
          <text x="380" y="23">
            {uiText("webAuthAccess:reinforce")}
          </text>
        </g>
      </svg>
      <ul className="flex flex-wrap justify-between gap-3 text-[13px] text-foreground-muted">
        {(
          [
            "webAuthAccess:review_using_the_forgetting_curve",
            "webAuthAccess:set_a_goal_and_follow_your_plan",
            "webAuthAccess:earn_rewards_for_consistency"
          ] as const
        ).map((key) => (
          <li key={key}>
            <span aria-hidden className="mr-1.5 text-primary">
              ✓
            </span>
            {uiText(key)}
          </li>
        ))}
      </ul>
    </section>
  );
}
