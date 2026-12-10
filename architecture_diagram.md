# Architecture diagrams

Pictures of how Recipe App fits together. GitHub and VS Code (with a Mermaid preview) draw them automatically.
For the written detail behind them, see [architecture.md](architecture.md).

1. [The big picture](#1-the-big-picture)
2. [Inside the app](#2-inside-the-app)
3. [Signing in to Fuelin](#3-signing-in-to-fuelin)
4. [This week: reading Fuelin and colouring days](#4-this-week-reading-fuelin-and-colouring-days)
5. [Recipes for a day](#5-recipes-for-a-day)
6. [Asking the coach](#6-asking-the-coach)
7. [From recipes to shopping list](#7-from-recipes-to-shopping-list)
8. [What's stored where](#8-whats-stored-where)
9. [Tests and safety nets](#9-tests-and-safety-nets)

---

## 1. The big picture

Who talks to whom. Fuelin is only ever **read**; the Anthropic key only ever lives in Firebase.

```mermaid
flowchart LR
  Claire(["👤 Claire<br/>iPhone + Expo Go"])

  subgraph Phone["📱 Recipe App on the phone"]
    App["React Native app<br/>5 tabs"]
    Store[("Phone storage<br/>SecureStore + AsyncStorage")]
  end

  subgraph Firebase["☁️ Firebase · europe-west2"]
    Auth["Firebase Auth<br/>anonymous"]
    SR["suggestRecipes<br/>Cloud Function"]
    AC["askCoach<br/>Cloud Function"]
    Secret[["ANTHROPIC_API_KEY<br/>secret"]]
  end

  Fuelin["🏃 Fuelin<br/>OAuth + MCP"]
  Claude["🤖 Anthropic API<br/>Claude"]
  Pages["GitHub Pages<br/>sign-in bounce page"]

  Claire --> App
  App <--> Store
  App -- "sign in (OAuth)" --> Fuelin
  Fuelin -- "redirect" --> Pages -- "back into app" --> App
  App -- "read-only tools" --> Fuelin
  App -- "anonymous sign-in" --> Auth
  App -- "callable" --> SR
  App -- "callable + Fuelin token" --> AC
  Secret -.-> SR
  Secret -.-> AC
  SR -- "structured output" --> Claude
  AC -- "MCP connector" --> Claude
  Claude -- "read-only tools,<br/>using Claire's token" --> Fuelin
```

## 2. Inside the app

How the code is layered. Screens use services and utils. Only services talk to the outside world, and utils are pure maths (no network, no storage), which keeps them easy to test.

```mermaid
flowchart TB
  App["App.js<br/>tab bar + theme"]

  subgraph Screens["src/screens"]
    Week["WeekScreen<br/>This week"]
    Foods["FoodsScreen<br/>My foods"]
    Recipes["RecipesScreen<br/>Recipes"]
    Shop["ShoppingScreen<br/>Shopping"]
    Coach["CoachScreen<br/>Coach"]
  end

  subgraph UI["Look and feel"]
    Theme["theme.js<br/>colours, spacing, text"]
    Kit["components/ui.js<br/>AppButton · Card · Tag · MacroPills · Stepper"]
  end

  subgraph Services["src/services · talk to the outside world"]
    FAuth["fuelinAuth.js<br/>sign-in, tokens"]
    FMcp["fuelin.js<br/>MCP client"]
    SMac["macros.js<br/>week from Fuelin"]
    Prefs["preferences.js<br/>food choices"]
    Plan["plan.js<br/>week plan"]
    Rec["recipes.js<br/>→ suggestRecipes"]
    Co["coach.js<br/>→ askCoach"]
    Fb["firebase.js<br/>app + auth"]
  end

  subgraph Utils["src/utils · pure maths"]
    UMac["macros.js<br/>kcal · summariseWeek · dayLeft · dayLabel · dayCalories"]
    UShop["shoppingList.js<br/>buildShoppingList"]
  end

  App --> Week & Foods & Recipes & Shop & Coach
  Screens -.-> UI

  Week --> FAuth & SMac & UMac
  Foods --> Prefs
  Recipes --> SMac & Prefs & Rec & Plan & UMac
  Shop --> Plan & UShop & UMac
  Coach --> Co

  SMac --> FMcp & UMac
  Prefs --> FMcp
  FMcp --> FAuth
  Rec --> Fb
  Co --> Fb & FAuth & Prefs
```

## 3. Signing in to Fuelin

OAuth with PKCE. Fuelin only accepts `https` return addresses, so a tiny page on GitHub Pages passes the answer back into the app.

```mermaid
sequenceDiagram
  autonumber
  actor C as Claire
  participant W as This week tab
  participant A as fuelinAuth.js
  participant S as SecureStore
  participant F as Fuelin
  participant P as GitHub Pages<br/>docs/oauth

  C->>W: Tap "Sign in to Fuelin"
  W->>A: signIn()
  A->>S: Saved app registration?
  alt not registered yet (or for another address)
    A->>F: Register app (no secret)
    F-->>A: client_id
    A->>S: Save client_id
  end
  A->>F: Open login page (PKCE + state)
  C->>F: Logs in
  F->>P: Redirect with code + state
  P->>A: Forward into the app
  A->>A: Check state matches
  A->>F: Exchange code for tokens
  F-->>A: Access + refresh tokens
  A->>S: Save tokens
  W->>W: Load the week
  Note over A,S: Later, getAccessToken() refreshes stale tokens automatically.
```

## 4. This week: reading Fuelin and colouring days

The app re-reads Fuelin whenever it might have changed: when the tab opens, when Claire comes back to the app, and when she pulls down.

```mermaid
sequenceDiagram
  autonumber
  actor C as Claire
  participant W as This week tab
  participant M as services/macros.js
  participant MCP as fuelin.js
  participant F as Fuelin
  participant U as utils/macros.js

  alt tab opened, app back in front, or pull-down
    W->>M: getWeeklyMacros()
    M->>MCP: callTool("get_week_summary")
    MCP->>F: initialize (once) + tools/call
    F-->>MCP: Week summary
    MCP-->>M: text
    M->>U: summariseWeek()
    U-->>W: eaten, goal, still to eat, days
    W->>U: dayCalories() for each day
    U-->>W: target, actual, colour
    W-->>C: Cards + "Updated from Fuelin at 12:41"
  end
  opt Fuelin fails (e.g. sign-in expired)
    W-->>C: Error shown, Refresh and Sign out still available
  end
```

How a day gets its colour (calories are worked out from macros: 4 kcal per gram of protein and carbs, 9 per gram of fat):

```mermaid
flowchart TD
  D["A day from Fuelin"] --> Fut{"Future day?"}
  Fut -- yes --> T["'Target 1,550 kcal'<br/>no colour"]
  Fut -- no --> Zero{"Nothing logged?"}
  Zero -- yes --> N["'Nothing logged'<br/>no colour"]
  Zero -- no --> Off["How far off target?<br/>(over or under)"]
  Off -- "≤ 10%" --> G["🟢 green"]
  Off -- "10–25%" --> Am["🟠 amber"]
  Off -- "> 25%" --> R["🔴 red"]
  G & Am & R --> Today{"Today?"}
  Today -- yes --> SF["add 'so far'"]
```

## 5. Recipes for a day

One request gets a breakfast, lunch, snack and 3 dinners for the chosen day, in Claire's styles and spice level.

```mermaid
sequenceDiagram
  autonumber
  actor C as Claire
  participant R as Recipes tab
  participant M as services/macros.js
  participant P as preferences.js
  participant RS as recipes.js
  participant FA as Firebase Auth
  participant SR as suggestRecipes
  participant AI as Claude
  participant S as AsyncStorage

  C->>R: Pick a day, tap "Suggest recipes for this day"
  R->>M: Re-read Fuelin (anything logged since)
  M-->>R: That day's goals, eaten, carb level
  R->>P: loadPrefs()
  P-->>R: include, exclude, dinner styles, spice
  R->>RS: getRecipes(day, carb level, still to eat, …, dinnerOptions 3)
  opt not signed in to Firebase
    RS->>FA: signInAnonymously()
  end
  RS->>SR: callable (count 6)
  SR->>AI: Prompt + recipe schema (structured output)
  AI-->>SR: 6 recipes
  SR-->>RS: { recipes }
  RS-->>R: recipes
  R->>S: Save under that day (recipes_by_day)
  R-->>C: Breakfast, Lunch, "Dinner: choose one of 3", Snack
```

## 6. Asking the coach

Claude reads Fuelin itself through Anthropic's MCP connector, with Claire's token for that one question. Only read tools are switched on.

```mermaid
sequenceDiagram
  autonumber
  actor C as Claire
  participant CT as Coach tab
  participant CS as coach.js
  participant AC as askCoach
  participant AI as Claude
  participant F as Fuelin

  C->>CT: Ask a question
  CT->>CS: askCoach(chat without errors)
  CS->>CS: Fuelin token + food lists
  CS->>AC: callable { fuelinToken, chat, include, exclude }
  AC->>AI: Last 20 messages, coach instructions,<br/>Fuelin MCP server, read-only tools only
  loop up to 4 rounds while Claude pauses
    AI->>F: Read tools (get_day, get_week_summary, …)
    F-->>AI: Plan data
  end
  AI-->>AC: Answer
  AC-->>CS: { reply }
  CS-->>CT: reply
  CT-->>C: Reply bubble
  Note over AC,F: Write tools (log_food, skip_meal, log_weight, …) are always off.<br/>The token is used for this question only and never stored.
```

## 7. From recipes to shopping list

```mermaid
flowchart LR
  subgraph Recipes["Recipes tab"]
    Card["Recipe card<br/>− 2 + servings"] -- "Add to my week" --> ATP["addToPlan(recipe, servings, day)<br/>same recipe + day is replaced"]
  end

  ATP --> WP[("week_plan<br/>[{ recipe, servings, day }]")]

  subgraph Shopping["Shopping tab"]
    Meals["This week's meals<br/>by day, ✕ to remove"]
    BSL["buildShoppingList()<br/>scale by servings ·<br/>merge same item + unit ·<br/>group by aisle"]
    List["🥕 Fruit & veg · 🧀 Dairy · …<br/>tick boxes · x of y ticked"]
  end

  WP --> Meals
  WP --> BSL --> List
  List <--> Ticks[("shopping_ticks")]
```

## 8. What's stored where

Everything personal stays on the phone. The Cloud Functions keep nothing.

```mermaid
flowchart TB
  subgraph Secure["🔒 SecureStore (encrypted)"]
    FC["fuelin_client<br/>app registration"]
    FT["fuelin_tokens<br/>access + refresh"]
  end

  subgraph Async["💾 AsyncStorage"]
    FP["food_prefs<br/>include · exclude · cuisines · spice · dietaryPreference"]
    WPl["week_plan<br/>recipes + servings + day"]
    RBD["recipes_by_day<br/>suggestions per day, this week only"]
    ST["shopping_ticks"]
    FBA["Firebase sign-in"]
  end

  subgraph Cloud["☁️ Firebase"]
    Sec[["ANTHROPIC_API_KEY"]]
    Stateless["suggestRecipes · askCoach<br/>store nothing"]
  end

  FAuthS["fuelinAuth.js"] --> FC & FT
  PrefsS["preferences.js"] --> FP
  PlanS["plan.js"] --> WPl
  RecScr["RecipesScreen"] --> RBD
  ShopScr["ShoppingScreen"] --> ST
  FbS["firebase.js"] --> FBA
  Sec -.-> Stateless
```

## 9. Tests and safety nets

What runs, and when. Details in [testing.md](testing.md).

```mermaid
flowchart LR
  Dev["💻 Change made"] --> Commit{"git commit"}
  Commit -- "pre-commit: npm test" --> Push{"git push"}
  Push -- "pre-push: regression pack" --> GH["GitHub"]
  GH -- "Actions: regression pack<br/>+ coverage report" --> Green["✅ main"]

  subgraph Pack["Regression pack · npm run test:regression"]
    Lint["expo lint"]
    Unit["Unit<br/>src/**/*.test.js"]
    Fn["Cloud Functions<br/>functions/index.test.js"]
    Func["Functional<br/>tests/functional/"]
    Reg["Named regression tests<br/>regression.test.js"]
    Cov["Coverage minimums<br/>90% lines"]
  end

  Lint --> Unit --> Fn --> Func --> Reg --> Cov
```
