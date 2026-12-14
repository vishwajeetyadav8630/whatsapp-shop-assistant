# WhatsApp shop assistant

Your shop answers WhatsApp by itself: rates, timing, delivery, address, and it takes the order with the customer's name and phone number, even when the shop is closed.

![Demo conversation](screenshots/chat-1-menu.png)

## What it does

- Answers the questions you answer all day: rate list, opening hours, delivery charge, address, UPI or cash.
- Takes an order: the customer writes what they want, the assistant asks for name and number, then saves the order with the total.
- Sends anything it does not know to you, instead of guessing.

![Order being taken](screenshots/chat-2-order.png)

The demo is the "Sharma Sweets" sample shop. Every message in the screenshots and the video comes from running this code, not from a mockup.

## See it working

![Demo in action](media/demo.gif)

- **60-second demo video:** [`media/demo.mp4`](media/demo.mp4) (GIF version: [`media/demo.gif`](media/demo.gif))
- **Screenshots:** above, and in [`screenshots/`](screenshots)
- **Live chat on your own menu:** ask me and I will set one up on your rates, usually the same day

No installation needed to watch any of it.

## Put it on your own WhatsApp number

See [`docs/SETUP-WHATSAPP.md`](docs/SETUP-WHATSAPP.md). You need a WhatsApp Business account and a Meta app; the shop's own number stays with the shop.

## Change the shop

Everything the assistant knows lives in `business.json`: name, hours, address, delivery rules, payment methods, and the menu with prices. Edit that file and restart. No code change needed.

## What it costs

- **Setup: ₹8,000 one time** for one shop: your menu and rules entered, WhatsApp Business configured, tested with you, handed over.
- **₹1,500 a month** after the first month, if you want changes and monitoring. Optional.
- **Meta's own message fees** are separate and go to Meta from your account. Replies to customers who message you first are free; bulk offer broadcasts are charged by Meta (about ₹0.86 per message in India).

Contact: vishwajeetyadav8630@gmail.com, or reply on WhatsApp.

## What this is not

It is not a CRM, it does not read your billing software, and it does not send marketing broadcasts. It answers customers and takes orders.

## For developers

Node 20 or newer, no dependencies. `npm start` runs it locally on port 3000, `npm test` runs the 9 tests. The assistant logic is `src/assistant.js`, the shop's data is `business.json`, and the WhatsApp Cloud API setup is in [`docs/SETUP-WHATSAPP.md`](docs/SETUP-WHATSAPP.md).

## License

MIT. See [LICENSE](LICENSE).
