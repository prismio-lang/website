---
title: Grammar reference
description: Compact EBNF-style grammar for declarations, statements, types, and expressions accepted by Prismio 0.3.
status: stable
draft: true
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [specification, grammar, ebnf, parser]
related: [language/lexical-structure, specification/evaluation, specification/conformance]
---

The notation uses `*` for repetition, `?` for optional syntax, `|` for alternatives, and quoted terminal text. It is a readable compiler-derived contract, not a generated parser artifact. Lexical validity, semantic type checks, and ownership rules further restrict syntactically valid programs.

## Declarations, statements, and types

```text
program        = declaration* EOF ;
declaration    = importDecl | letDecl | functionDecl | externDecl
               | structDecl | enumDecl ;
importDecl     = "import" qualifiedName ("." "*")? ("as" identifier)?
               | "import" "{" importEntry ("," importEntry)* ","? "}" "from" qualifiedName
               | "import" "*" "from" qualifiedName
               | "from" qualifiedName "import" "{" importEntry ("," importEntry)* ","? "}"
               | "from" qualifiedName "import" "*" ;
importEntry    = identifier ("as" identifier)? ;
functionDecl   = "fn" identifier typeParams? "(" parameters? ")" returnType? block ;
typeParams     = "<" identifier ("," identifier)* ">" ;
externDecl     = externFnDecl | externLetDecl ;
externFnDecl   = "extern" "fn" identifier "(" externParameters? ")" returnType? ;
externLetDecl  = "extern" "let" "mut"? identifier ":" type ;
returnType     = "->" type ;
structDecl     = "struct" identifier typeParams? "{" fields? "}" ;
fields         = field (separator field)* ","? ;
separator      = "," | newline ;
field          = ("public" | "internal")? ("borrow" "mut"?)?
                 identifier ":" type ("=" expression)? ;
enumDecl       = "enum" identifier typeParams? "{" variants? "}" ;
variants       = variant (separator variant)* ","? ;
variant        = identifier ("(" type ("," type)* ")")? ;
letDecl        = "let" "mut"? "unique"? pin? identifier
                 (":" type)? ("=" expression)? ;
pin            = "pin" "(" tier ")" ;
type           = identifier typeArgs? | "[" type "]" | type "?" | functionType ;
functionType   = "fn" "(" (type ("," type)*)? ")" ("->" type)? ;
typeArgs       = "<" type ("," type)* ">" ;

statement      = letDecl | block | ifStmt | loopKind | labeledLoop
               | matchStmt | regionStmt | breakStmt | continueStmt
               | returnStmt | expressionStmt ;
ifStmt         = "if" "(" expression ")" block ("else" (block | ifStmt))? ;
loopKind       = whileStmt | loopStmt | forStmt | repeatStmt ;
labeledLoop    = identifier "@" loopKind ;
whileStmt      = "while" "(" expression ")" block ;
loopStmt       = "loop" block ;
repeatStmt     = "repeat" "(" expression ")" block ;
forStmt        = "for" (forHeader | "(" forHeader ")") block ;
forHeader      = forBinding "in" expression (range expression ("step" expression)?)? ;
forBinding     = identifier | "(" identifier "," identifier ")" ;
range          = ".." | "..<" ;
breakStmt      = "break" ("@" identifier)? ;
continueStmt   = "continue" ("@" identifier)? ;
matchStmt      = "match" "(" expression ")" "{" matchArm* "}" ;
matchArm       = (pattern | "_") "=>" block ;
pattern        = expression | variantPattern ;
variantPattern = identifier typeArgs? "." identifier ("(" identifier ("," identifier)* ")")? ;
regionStmt     = "region" identifier ("pin" "(" integer ")")? block ;
block          = "{" statement* "}" ;
```

`repeat` and `step` are contextual: `repeat` begins a `repeatStmt` only at the start of a statement when a parenthesised count and a block follow, and `step` is read only after a range's end, so both remain ordinary names elsewhere. The label in `breakStmt` and `continueStmt` must be on the same line as the keyword. A slice is an index expression whose brackets hold a range, `base "[" expression range expression "]"`.

Function parameters take an optional leading `sink` or `inout` mode and an optional contextual `unique`, followed by `name: Type`. Expressions include literals, names, calls, struct and array literals, field/index access, unary and binary operations, assignments, and `as` casts.

A type name followed by `<` is a type-argument list wherever a type is expected. In expression position the same shape appears before `{` (a generic struct literal), before `(` (a call with written type arguments), and before `.` (a qualified enum variant); these are told apart from a comparison by scanning to the closing `>` and looking at the token after it.

In the body of a `struct`, `enum`, `codeset` or struct variant, each item ends at a comma or a line break. Two items on one line need the comma (`P3028`).

Block comments are `/* ... */` and nest; see [lexical structure](/language/lexical-structure). Semicolons and `try` forms are not in the 0.1 grammar.

Methods, `impl` blocks, traits and closures **are**. A declaration may carry a leading visibility modifier, and an `impl` body holds `fn` declarations that may each carry one:

```text
declaration    = importDecl | implDecl | traitDecl
               | visibility? (letDecl | constDecl | fnModifier* fnDecl | propDecl | externDecl
                              | structDecl | enumDecl | typeAliasDecl) ;
typeAliasDecl  = "type" identifier typeParams? "=" type ;
fnModifier     = "cold" | "hot" | "inline" ("(" ("always" | "never") ")")? | "noinline"
               | "noreturn" | "const" | "async" | "export" | "naked"
               | "section" "(" string ")" | "align" "(" integer ")" ;
constDecl      = "const" identifier (":" type)? "=" expression ;
visibility     = "public" | "private" | "internal" ;
tag            = "@" identifier ("(" (tagArg ("," tagArg)*)? ")")? ;
tagArg         = (identifier ":")? (literal | identifier) ;
implDecl       = "impl" typeName ("for" typeName)? "{" implMember* "}" ;
implMember     = visibility? (fnModifier* fnDecl | propDecl) ;
propDecl       = "prop" identifier "(" parameter ")" returnType block ;
traitDecl      = "trait" identifier "{" fnSignature* "}" ;
closureExpr    = "|" parameters? "|" (expression | block) ;
```

A visibility modifier is accepted on a function, a method inside an `impl` block, a global `let`, a foreign declaration (`extern fn`, `extern let`), a `struct` and an `enum`. A struct and an enum are `internal` when unmarked. On a `trait`, an `impl` block or an `import` there is no declaration to restrict, and the marker is a parse-time rejection rather than one that is accepted and ignored.

`prop` is contextual: it begins a `propDecl` only when a name follows it in declaration position, so it remains an ordinary name elsewhere. A property is read without parentheses (`x.length`) and a method called with them; writing either one the other way is a semantic error, as are a property with more than one parameter, no return type, or an owned return type.

Any `tag*` may stand before a declaration, a field, a variant, an `impl` or `trait` member and a statement; which tags are accepted where is decided after parsing ([tags](/language/tags)).

The function modifiers are contextual in the same way: each marks a function only in a run of modifier words that ends in `fn`, so a variable called `cold`, `hot` or `const` keeps compiling. They combine in any order. The [inlining markers](/language/functions#inlining) are `inline` (a hint), `inline(always)`, `inline(never)` and `noinline` (a spelling of `inline(never)`); a [cold function](/language/functions#cold-functions) is never inlined and calls to it are treated as unlikely; a [hot function](/language/functions#hot-functions) is optimised for speed; a [`noreturn`](/language/functions#functions-that-do-not-return) function never returns to its caller, which the compiler checks; and a [`const fn`](/language/functions#constant-functions) may also be called by a constant. The markers change code placement and promises, not behaviour. Pairs that contradict each other (`cold` with `hot` or `inline`, `inline` with `noinline`, `naked` with `inline`, `const` with `async`, `naked` or `noreturn`) and a word written twice are parse errors, and a method takes none of `export`, `naked`, `section` and `align`.

`const` also begins a [`constDecl`](/language/variables#constants) when a name follows it: an immutable binding whose value the compiler works out at compile time, at top level or inside a function. `const mut` and a `const` with no value are parse errors.

An `impl` member without a `self` parameter is an associated function; a generic `impl` (`impl Box<Int>`) is rejected.

## Parameters

Ordinary function parameters use this shape:

```text
parameters     = parameter ("," parameter)* ;
parameter      = parameterMode? "unique"? identifier ":" type ;
parameterMode  = "sink" | "inout" ;
```

`unique` is experimental contextual syntax. An ordinary move-only parameter with no explicit mode borrows for the call. Parameter types are required.

Foreign parameters reuse typed parameter structure and may add an FFI ownership contract after the parameter type. Return types on an extern declaration may also carry their supported contract. Contract validity is checked separately from parsing.

An `extern let` takes no contract, requires its type, and has no initializer; a written `= expression` is a parse error rather than an ignored value. Which types it may name is a semantic rule -- see [foreign globals](/language/ffi#foreign-globals).

## Expressions

The expression grammar uses precedence climbing. This compact form describes the accepted families:

```text
expression     = binaryExpression ;
binaryExpression
               = unaryExpression (binaryOp unaryExpression)* ;
unaryExpression
               = ("!" | "-" | "~") unaryExpression
               | postfixExpression ;
postfixExpression
               = primaryExpression ("as" type)* ;
primaryExpression
               = literal | identifier | structLiteral | arrayLiteral
               | "(" expression ")" ;
suffix         = callSuffix | indexSuffix | memberSuffix ;
callSuffix     = "(" arguments? ")" ;
indexSuffix    = "[" expression "]" ;
memberSuffix   = "." identifier ;
```

Calls, indexing, and member selection bind most tightly through primary-expression suffix parsing. Prefix unary operators recurse, so repeated forms such as `!!flag` and `--value` parse when semantically valid. `as` casts form a postfix chain.

Binary precedence from low to high is `or`; `and`; equality; ordering; none-coalescing `??` (right-associative); bitwise OR; bitwise XOR; bitwise AND; shifts; addition/subtraction; multiplication/division/remainder.

## Literals and aggregates

```text
literal        = integer | float | string | character
               | "true" | "false" | "none" ;
arrayLiteral   = "[" (expression ("," expression)*)? "]" ;
structLiteral  = identifier "{" fieldInitializer
                 ("," fieldInitializer)* "}" ;
fieldInitializer
               = identifier ":" expression ;
```

Whether an integer literal fits its contextual type, whether all array elements agree, and whether a struct literal supplies the declared fields are semantic questions.

## Assignment statements

Assignment is recognized after parsing an expression-statement target:

```text
assignmentStmt = expression assignmentOp expression ;
assignmentOp   = "=" | "+=" | "-=" | "*=" | "/=" | "%="
               | "&=" | "|=" | "^=" ;
```

Semantic analysis restricts assignable destinations. Direct and compound assignment to a binding require `mut`. The target of a compound assignment is a variable, `*name`, or a path of member and index accesses rooted at a variable.

## Lexical exclusions

Statements do not end in `;`. Comments use `//`, and block comments are `/* ... */`. Raw strings and user lifetime tokens are not part of the 0.1 grammar.

The lexer reserves `throw`, but no declaration or statement production consumes it, so it produces a parse error when used. `trait` and `impl` are consumed by the declaration productions above.
