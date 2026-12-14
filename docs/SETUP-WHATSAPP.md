# Putting this on a shop's own WhatsApp number

The shop keeps its own number. Nothing here needs a new SIM.

## What the shop needs

1. A phone number that is not already on a personal WhatsApp account. A second number, or the shop's landline-style number, works.
2. A Facebook account for the shop (used only to create the Meta business account).
3. 30 minutes with me on a call, once.

## Steps

1. **Meta business account.** Go to business.facebook.com, create an account for the shop, fill the shop name and address.
2. **WhatsApp Business app.** Install "WhatsApp Business" on the shop phone, register the number, add the shop name, hours and address. For simple shops this app alone covers replies; the API below is for the assistant.
3. **Meta app for the API.** At developers.facebook.com create an app of type Business, add the WhatsApp product. Meta gives a test number and a temporary token.
4. **Add the real number.** In WhatsApp > API Setup, add the shop's number and verify it by OTP.
5. **Permanent token.** Create a System User in business settings, give it the `whatsapp_business_messaging` permission, and generate a permanent token.
6. **Point Meta at the server.** Set the webhook URL to `https://<your-host>/webhook` and the verify token to the same value as `WHATSAPP_VERIFY_TOKEN`.
7. **Run the assistant.** Set `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID` and `WHATSAPP_VERIFY_TOKEN`, then `npm start`. Send "hi" from another phone and check the reply.
8. **Enter the shop's own details** in `business.json`: menu and prices, hours, delivery rules, address, payment methods.
9. **Hand over.** Show the owner where orders are saved (`data/orders.jsonl`), how to change a price, and who to call when something breaks.

## Notes

- Keep the token out of git. Use environment variables, never a committed file.
- Meta charges per delivered template message. Replies inside a customer-initiated conversation are free. Check the current India rates on Meta's pricing page before promising a shop a monthly cost.
- If the shop only needs canned replies and a catalogue, the free WhatsApp Business app may be enough and this server is unnecessary. Say so instead of selling the bigger thing.
