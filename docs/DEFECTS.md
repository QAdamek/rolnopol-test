# Defects found in Rolnopol

Found in Rolnopol 1.126.0 while building the suite, and reproduced against the running container unless the entry says otherwise. Rolnopol is made for practising testing and contains deliberate defects, so some of these are probably intended.

| #   | Defect                                                                                                                                          | Found by                        | In the suite                           |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | -------------------------------------- |
| 1   | [Deleting a user hands their money to the next person who registers](#1-deleting-a-user-hands-their-money-to-the-next-person-who-registers)     | calling the API                 | tests never delete their users         |
| 2   | [Money can be transferred to a deleted user](#2-money-can-be-transferred-to-a-deleted-user)                                                     | calling the API                 | not covered                            |
| 3   | [A deleted user's token keeps working](#3-a-deleted-users-token-keeps-working)                                                                  | calling the API                 | not covered                            |
| 4   | [Signing in through the form over plain http fails in WebKit on Linux](#4-signing-in-through-the-form-over-plain-http-fails-in-webkit-on-linux) | the registration test in WebKit | an expected failure in WebKit on Linux |
| 5   | [One server error shows two identical error notifications](#5-one-server-error-shows-two-identical-error-notifications)                         | the mocked test                 | not covered                            |
| 6   | [`aria-expanded` never changes on the collapsible form headers](#6-aria-expanded-never-changes-on-the-collapsible-form-headers)                 | building the expense test       | not covered                            |
| 7   | [`referenceId` has a different type on each side of a transfer](#7-referenceid-has-a-different-type-on-each-side-of-a-transfer)                 | building the transfer test      | the schemas leave the field out        |
| 8   | [Misleading validation messages on transfers](#8-misleading-validation-messages-on-transfers)                                                   | calling the API                 | not covered                            |
| 9   | [The timestamp of a 429 response is frozen](#9-the-timestamp-of-a-429-response-is-frozen)                                                       | calling the API                 | not covered                            |
| 10  | [An unknown transfer recipient is answered with 400](#10-an-unknown-transfer-recipient-is-answered-with-400)                                    | calling the API                 | not covered                            |
| 11  | [The startup log prints a broken admin address](#11-the-startup-log-prints-a-broken-admin-address)                                              | the application's log           | not covered                            |
| 12  | [Frontend request timeouts are probably reported as network errors](#12-frontend-request-timeouts-are-probably-reported-as-network-errors)      | reading the source              | not covered                            |

## 1. Deleting a user hands their money to the next person who registers

A new user gets the highest existing ID plus one, so deleting the newest user frees its ID. The user's financial account is not deleted with it, and the next person to register gets that account, with its balance and history.

In one check, user 20 was deleted with 122 ROL. The next registration got ID 20 and an account holding 123 ROL, the 122 plus a transfer sent after the deletion, with four transactions it never made.

In the suite: the tests leave their users in place. In a parallel run, one test's leftover money would otherwise turn up in another test's new account ([decision 5](DECISIONS.md#5-every-test-creates-its-own-data-and-leaves-it-in-place)).

## 2. Money can be transferred to a deleted user

The transfer checks that the recipient's financial account exists, not the recipient, and the orphaned account of defect 1 still does. The transfer succeeds, and the money lands in that account, and later with whoever inherits the ID.

## 3. A deleted user's token keeps working

Right after a user was deleted, `GET /api/v1/financial/account` with their token still answered 200 with the account, while the profile answered 404. Endpoints that do not load the user accept the token. The token was revoked only when someone else registered with the same ID.

## 4. Signing in through the form over plain http fails in WebKit on Linux

The frontend writes its sign-in cookie with the attribute `secure=false`. Browsers read only the attribute's name, so the cookie is marked Secure. Chromium, Firefox and WebKit on macOS accept a Secure cookie on `http://localhost`. WebKit on Linux drops it, and the login page never moves on. The API login behind the form succeeds. On plain http under any name other than `localhost`, every browser drops the cookie.

In the suite: the registration test is marked as an expected failure in WebKit on Linux, which is the WebKit that CI and the containerised run use, so the run notices when the defect is fixed ([decision 22](DECISIONS.md#22-a-known-defect-in-the-application-is-marked-as-an-expected-failure)). The containerised run reaches the application as `localhost` for the same reason ([decision 25](DECISIONS.md#25-the-suite-also-runs-in-the-official-playwright-container)).

## 5. One server error shows two identical error notifications

The frontend's API service reports every failed response. For a 5xx it then throws an error inside its own `try`, and the `catch` reports it a second time. The page shows two "Error" notifications with the same text.

Found while building the mocked test, which answers the transaction history with a 500. The test checks what the farmer needs to see, the reason in the history and the balance, and does not count notifications.

## 6. `aria-expanded` never changes on the collapsible form headers

The "Add New Transaction" and "Transfer Funds" headers set `aria-expanded` once, from the initial state, and the toggle never updates it. A screen reader announces "collapsed" while the form is open.

## 7. `referenceId` has a different type on each side of a transfer

The sender's history holds the recipient's ID as a number, the recipient's history holds the sender's ID as a string.

In the suite: the response schemas leave the field out, so the transfer test does not depend on either type.

## 8. Misleading validation messages on transfers

A negative amount is refused with "Amount can have maximum 2 decimal places", and an amount of 0 with "Missing required fields: toUserId, amount, description". Both are refused, as they should be; only the reason is wrong.

## 9. The timestamp of a 429 response is frozen

The rate limiter's 429 response carries a `timestamp` taken when the server started, not when the request was refused.

## 10. An unknown transfer recipient is answered with 400

A transfer to an ID that does not exist is refused with 400 and "Recipient user does not exist", where 404 would say more. Arguably a design choice.

## 11. The startup log prints a broken admin address

The log at startup gives the admin page as `http://localhost:3000/null/kraken.html`.

## 12. Frontend request timeouts are probably reported as network errors

From reading the source, not reproduced. The frontend's API service aborts a request after 15 seconds, which raises a `TimeoutError`, but it checks for an `AbortError`, so a timeout would be reported as a failed connection.
