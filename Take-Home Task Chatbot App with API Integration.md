# **Take-Home Task: Chatbot App with API Integration**

**Stack:** TypeScript \+ React *or* Angular (your choice), HTML/CSS

We'd rather see a focused, well-explained submission than one that took your whole weekend.

## **Scenario**

Build a small app with a public home page, a login screen, a logged-in dashboard, and a chat widget. The backend is already deployed, so there is nothing to install or run.

## **Backend**

**Base URL:** https\://mock-api-production-3d66e068.up.railway.app 

**Postman collection:** attached ([postman\_collection.json](https://github.com/AZ-SimpleSolution/Chat-mock-API/blob/main/postman_collection.json)). Import it, set baseUrl, and try every endpoint before you start.

You don't need to run the backend. The repo is there so you can read the API contract, the response shapes and the simulated behaviour in its README.

**Login:** username candidate-\<yourname\> (for example candidate-jane), password password123. Use your own suffix, because the server is shared with other candidates and this gives you a private chat history.

| Method | Path | Auth | Description |
| :---- | :---- | :---- | :---- |
| GET | /api/public/home | none | Content for the home page |
| POST | /api/auth/login | none | Body { username, password }, returns { token } |
| GET | /api/dashboard | Bearer token | Logged-in user, stats and recent activity |
| GET | /api/messages | Bearer token | Chat history |
| POST | /api/chat | Bearer token | Body { message }, returns { reply } |
| POST | /api/chat/stream | Bearer token | Bonus: streamed reply (SSE) |

### **Intentional behaviour you need to handle**

* Home and dashboard responses take about 0.5 seconds.  
* Chat replies take 1-3 seconds.  
* About 20% of /api/chat requests fail with a 500.  
* Your 5th chat request returns a 401 once, to simulate an expired token. You'll need to log in again after that.  
* Errors come back as JSON: { status, error, message, timestamp }.

## **Requirements**

### **Must have**

* **Home page (/, public):** render the content from /api/public/home ( features, stats, announcements). It must work without logging in, and show loading and error states with a Retry button. Include a clear "Log in" call to action.  
* **Login screen:** store the token and send it as a Bearer header on every protected request.  
* **Dashboard (protected):** show the user, stats and recent activity from /api/dashboard, with loading and error states.  
* **Route protection:** the dashboard and chat are only reachable when logged in, otherwise redirect to login. Include a logout action and navigation between pages.  
* **Chat window** showing user and bot messages, with auto-scroll to the latest message.  
* **Typing indicator** while waiting for the bot's reply.  
* **Error handling:** show a clear error message with a Retry button when a request fails.  
* On a **401** from any protected request, redirect to login. Use an interceptor (Axios interceptor, Angular HttpClient interceptor, etc.).  
* **Fully typed code:** no any, and interfaces for all API responses.  
* **Responsive layout** for mobile and desktop, using Flexbox or Grid.

### **Nice to have (bonus, only if time allows)**

* Streaming bot reply, word by word. You can use POST /api/chat/stream (see the backend README) or simulate it on the client.  
* Persist chat history across page refresh.  
* Disable the send button while loading, and handle empty input.  
* 2-3 unit tests (for example the API service, a route guard, or a message component).  
* Basic accessibility: labels, Enter to send, focus management.

## **Deliverables**

Create **your own new public GitHub repo**  for your frontend.

Deploy your project and give us link that we can browse from chrome or any other browser.

* Submit the github repo link  
* a live link that opens in Chrome or any other browser  
* a README in the repo

It lists free hosting options (Vercel, Netlify, GitHub Pages, Firebase Hosting, Cloudflare Pages).

What we look at

* **TypeScript quality:** proper types, no any, clean interfaces.  
* **API integration:** service layer, interceptors, auth handling, retry logic.  
* **Routing and auth flow:** public vs protected pages, guards, redirects.  
* **UI/CSS:** responsive and usable. Please don't let a UI library do all the work.  
* **Component design and state management.**  
* **Code quality:** readable structure, meaningful commits.  
* **Edge cases:** loading, empty, error and expired-token states.  
* **README:** clear setup and honest trade-offs.

## **Tips**

* Commit as you go, with meaningful messages. We like to see how the work progressed.  
* Keep API calls out of your components and put them in a service layer.  
* If you run out of time, that's fine. Tell us in the README what's missing and how you'd finish it.  
* If the server seems down, or the 401 behaviour looks wrong, email us.


Good luck\!