"""Run interactively from a private server terminal before enabling admin login."""
import base64
from getpass import getpass
from pathlib import Path
import secrets
import sys

from dotenv import dotenv_values, set_key


def enroll(path):
    from app.api.routes.admin_ops import _verify_totp_code

    if not path.is_file():
        raise SystemExit("Missing .env. Run from the backend project directory.")
    if dotenv_values(path).get("ADMIN_TOTP_SECRET"):
        raise SystemExit("Owner authenticator already configured. No changes made.")
    secret = base64.b32encode(secrets.token_bytes(20)).decode("ascii")
    import qrcode

    print("Google Authenticator > + > Scan a QR code. Keep this terminal private.")
    qr = qrcode.QRCode(border=4)
    qr.add_data(f"otpauth://totp/World%20Game:Owner?secret={secret}&issuer=World%20Game")
    try:
        qr.print_ascii(tty=True)
    except (UnicodeError, OSError):
        print("QR display unavailable.")
    print("For manual setup choose Enter a setup key. Copy only the line below the label.")
    print("Account name: World Game Owner. Type: Time based.")
    print("Private setup key (never share)")
    print(secret)
    code = getpass("Enter the six-digit code to confirm: ")
    if not _verify_totp_code(secret, code):
        raise SystemExit("Invalid code. No changes made. Remove the unused entry and retry.")
    if not set_key(str(path), "ADMIN_TOTP_SECRET", secret)[0]:
        raise SystemExit("Could not save owner setup.")
    print("Owner enrolled. Restart the backend and use the next code to sign in.")


if __name__ == "__main__":
    if not sys.stdin.isatty() or not sys.stdout.isatty():
        raise SystemExit("Use a private interactive terminal.")
    enroll(Path(__file__).resolve().with_name(".env"))
