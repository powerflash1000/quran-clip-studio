# 👥 الفريق أونلاين: إنت + Claude + Codex على GitHub

كل حاجة بتحصل **على GitHub أونلاين** — من الموبايل أو أي جهاز، من غير ما تنزّل حاجة.

## إزاي تشتغل
1. افتح **Issue** جديد في الريبو (من الموبايل: تطبيق GitHub ← الريبو ← Issues ← New).
2. اكتب الطلب، وفي أوله مين: **`@claude`** أو **`@codex`** (أو الاتنين).
3. Claude بيشتغل لوحده أونلاين (GitHub Actions): بيعدّل على فرع لوحده ويفتح **Pull Request**.
   Codex بيشتغل في Codex cloud ويفتح PR برضه.
4. تقدر تطلب من واحد يراجع شغل التاني: في الـ PR اكتب `@codex review` أو `@claude راجع الـ PR ده`.
5. لما تشوف الـ PR وتعجبك النتيجة: دوس **Merge** ← الموقع بيتحدّث. **ولا حاجة بتنزل الموقع من غير ما إنت تدوس.**

## التجهيز (مرة واحدة)
- **Claude:** على جهازك اكتب في PowerShell `claude setup-token` ← هيطلّع كود طويل.
  في GitHub: الريبو ← Settings ← Secrets and variables ← Actions ← New repository secret
  الاسم: `CLAUDE_CODE_OAUTH_TOKEN` والقيمة: الكود. (ماتبعتش الكود في أي شات.)
- **Codex:** من https://chatgpt.com/codex اربط حساب GitHub واختار الريبو ده (Environment)،
  وفعّل الـ Code review / الـ GitHub integration.
- **Claude Code على الويب** (الجلسة الرئيسية) يقدر يتابع أي PR ويرد عليه: قوله «تابع الـ PR رقم كذا».
