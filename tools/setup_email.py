"""Configure SmartPlan Auth mail via the Supabase Management API."""
import json
import os
import getpass
from urllib.request import Request, urlopen
from urllib.error import HTTPError

URL = "https://api.supabase.com/v1/projects/znsupjfkicqffbdirvhz/config/auth"
BODY = """<div lang="ru" style="font:16px Arial,sans-serif;color:#202333;max-width:450px;margin:auto;padding:24px">
<h2 style="color:#6848ed">SmartPlan</h2>
<p>Введите этот одноразовый код в окне входа SmartPlan.</p>
<p style="background:#f4f1ff;padding:18px;text-align:center;font-size:30px;letter-spacing:5px"><b>{{ .Token }}</b></p>
<p>Никому не сообщайте код. Если вы не запрашивали вход, просто проигнорируйте письмо.</p></div>"""


def configure(token, smtp=None):
    def api(payload=None):
        data = json.dumps(payload).encode() if payload else None
        headers = {"Authorization": "Bearer " + token, "Content-Type": "application/json"}
        req = Request(URL, data=data, headers=headers, method="PATCH" if data else "GET")
        with urlopen(req, timeout=30) as response:
            return json.load(response) if not data else None

    changes = {}
    for template in ("confirmation", "magic_link"):
        changes[f"mailer_templates_{template}_content"] = BODY
        changes[f"mailer_subjects_{template}"] = "Код входа в SmartPlan"
    if smtp:
        changes.update(smtp)
    before = api()
    if any(before.get(k) != v for k, v in changes.items()):
        api(changes)
    after = api()
    for key, value in changes.items():
        if key != "smtp_pass" and str(after.get(key)) != str(value):
            raise SystemExit("Проверка не прошла для поля " + key)
    print("Оба шаблона проверены.")
    print("Внешний SMTP включён." if after.get("smtp_host") else "Встроенная почта только для команды.")


if __name__ == "__main__":
    token = os.getenv("SUPABASE_ACCESS_TOKEN") or getpass.getpass("Supabase Personal Access Token: ")
    smtp = None
    if input("Изменить SMTP? [да/нет] ").strip().lower() == "да":
        smtp = dict(smtp_host=input("SMTP host: ").strip(),
                    smtp_port=str(int(input("SMTP port: "))),
                    smtp_user=input("SMTP user: ").strip(),
                    smtp_pass=getpass.getpass("SMTP password: "),
                    smtp_admin_email=input("Email отправителя: ").strip(),
                    smtp_sender_name="SmartPlan")
        if not all(smtp.values()):
            raise SystemExit("Заполните все поля SMTP.")
    try:
        configure(token.strip(), smtp)
    except HTTPError as err:
        raise SystemExit(f"Supabase HTTP {err.code}. Проверьте доступ и параметры.") from None
