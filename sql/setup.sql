-- ============================================================
-- VisualLearn C# - Phase 4 Supabase setup
-- Paste this ENTIRE file into the Supabase SQL Editor and click Run.
-- ============================================================


create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'student' check (role in ('student','admin')),
  created_at timestamptz not null default now()
);


create table if not exists public.lessons (
  id text primary key,
  title text not null,
  module text,
  difficulty text,
  duration text,
  updated text,
  author text,
  content jsonb not null default '[]'::jsonb,
  concepts jsonb not null default '[]'::jsonb,
  practice jsonb,
  quiz jsonb,
  pdf_name text,
  pdf_size text,
  pdf_pages text,
  pdf_path text,
  status text not null default 'published' check (status in ('published','draft','archived'))
);


alter table public.profiles enable row level security;
alter table public.lessons enable row level security;


-- NOTE: we only ever read the CURRENT user's own row, so the policy
-- must NOT query `profiles` inside itself (that causes infinite recursion).
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select using (auth.uid() = id);
drop policy if exists "profiles_update" on public.profiles;
create policy "profiles_update" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);


drop policy if exists "lessons_select" on public.lessons;
create policy "lessons_select" on public.lessons for select using (true);
drop policy if exists "lessons_insert" on public.lessons;
create policy "lessons_insert" on public.lessons
  for insert with check ((select role from public.profiles where id = auth.uid()) = 'admin');
drop policy if exists "lessons_update" on public.lessons;
create policy "lessons_update" on public.lessons
  for update using ((select role from public.profiles where id = auth.uid()) = 'admin')
  with check ((select role from public.profiles where id = auth.uid()) = 'admin');
drop policy if exists "lessons_delete" on public.lessons;
create policy "lessons_delete" on public.lessons
  for delete using ((select role from public.profiles where id = auth.uid()) = 'admin');


create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'role', 'student'));
  return new;
end;
$$;


drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


insert into public.lessons
  (id, title, module, difficulty, duration, updated, author, content, concepts, practice, quiz, pdf_name, pdf_size, pdf_pages, pdf_path, status)
values
  ('introduction-to-csharp', 'Introduction to C#', 'Module 1', 'Beginner', '15 min', 'July 2026', 'VisualLearn Team', '[{"type": "paragraph", "text": "C# (pronounced “C sharp”) is a modern, object-oriented language created by Microsoft that runs on .NET. You’ll use it for desktop apps, games (via Unity), web services, and more. In this lesson you’ll write your very first program."}, {"type": "heading", "text": "What is a C# program?"}, {"type": "paragraph", "text": "Every C# console app starts in a Main method. The using System; line at the top gives you built-in features like printing text to the screen. Don’t worry about every keyword yet — focus on the overall shape."}, {"type": "code", "lang": "Program.cs", "code": "using System;\n\nclass Program\n{\n  static void Main()\n  {\n    Console.WriteLine(\"Hello, C#!\");\n  }\n}"}, {"type": "heading", "text": "Running your code"}, {"type": "paragraph", "text": "Save the file as Program.cs and run dotnet run in your terminal. You should see Hello, C#! printed. Congratulations — that’s your first running program!"}]'::jsonb, '["What C# and .NET are", "The role of the Main method", "Using Console.WriteLine", "Statements end with ;"]'::jsonb, '{"text": "Change the message inside the quotes and run the program again. Can you print your own name? What happens if you forget the semicolon at the end of the line?", "cta": "Open exercise →"}'::jsonb, '[{"q": "Where does a C# console app start executing?", "options": ["The first line of the file", "The Main method", "The class declaration"], "answer": 1}, {"q": "What does Console.WriteLine do?", "options": ["Reads user input", "Prints text to the screen", "Declares a variable"], "answer": 1}]'::jsonb, 'Introduction to C#.pdf', '2.4 MB', '8 pages', null, 'published'),

  ('variables-and-types', 'Variables & Types', 'Module 1', 'Beginner', '12 min', 'July 2026', 'VisualLearn Team', '[{"type": "paragraph", "text": "Variables are named boxes that store data. In C# every variable has a type that says what kind of data it can hold."}, {"type": "heading", "text": "Common types"}, {"type": "paragraph", "text": "int for whole numbers, double for decimals, string for text, and bool for true/false. You declare a variable with the type, a name, and optionally a starting value."}, {"type": "code", "lang": "Program.cs", "code": "int age = 20;\nstring name = \"Ada\";\nbool isStudent = true;\n\nConsole.WriteLine(name + \" is \" + age);"}, {"type": "heading", "text": "Why types matter"}, {"type": "paragraph", "text": "Because C# is statically typed, the compiler catches mistakes early — like trying to put text into a number variable."}]'::jsonb, '["What a variable is", "int, double, string, bool", "Declaring and assigning", "String concatenation"]'::jsonb, '{"text": "Declare three variables of different types and print them out on one line.", "cta": "Open exercise →"}'::jsonb, '[{"q": "Which type stores whole numbers?", "options": ["string", "int", "bool"], "answer": 1}, {"q": "What does “statically typed” mean?", "options": ["Types are checked at compile time", "The language has no types", "Types can change while running"], "answer": 0}]'::jsonb, 'Variables & Types.pdf', '1.8 MB', '6 pages', null, 'published'),

  ('control-flow', 'Control Flow', 'Module 2', 'Core', '14 min', 'July 2026', 'VisualLearn Team', '[{"type": "paragraph", "text": "Control flow decides which code runs and how often, using conditions and loops."}, {"type": "heading", "text": "if / else"}, {"type": "code", "lang": "Program.cs", "code": "int score = 85;\nif (score >= 60)\n{\n  Console.WriteLine(\"Passed\");\n}\nelse\n{\n  Console.WriteLine(\"Try again\");\n}"}, {"type": "heading", "text": "Loops"}, {"type": "paragraph", "text": "A for loop repeats a block a known number of times; a while loop repeats as long as a condition stays true."}, {"type": "code", "lang": "Program.cs", "code": "for (int i = 1; i <= 3; i++)\n{\n  Console.WriteLine(\"Count: \" + i);\n}"}]'::jsonb, '["if / else", "Comparison operators", "for loops", "while loops"]'::jsonb, '{"text": "Write a loop that prints the numbers 1 through 5, each on its own line.", "cta": "Open exercise →"}'::jsonb, '[{"q": "Which keyword runs code only when a condition is true?", "options": ["for", "if", "while"], "answer": 1}, {"q": "What does a for loop do?", "options": ["Runs the block once", "Repeats a set number of times", "Declares a variable"], "answer": 1}]'::jsonb, 'Control Flow.pdf', '2.0 MB', '7 pages', null, 'published'),

  ('methods', 'Methods', 'Module 2', 'Core', '13 min', 'July 2026', 'VisualLearn Team', '[{"type": "paragraph", "text": "Methods (also called functions) group code into reusable, named blocks. They can take inputs called parameters and return a result."}, {"type": "heading", "text": "Defining a method"}, {"type": "code", "lang": "Program.cs", "code": "static int Add(int a, int b)\n{\n  return a + b;\n}\n\nint result = Add(3, 4);\nConsole.WriteLine(result);"}, {"type": "heading", "text": "Why use methods?"}, {"type": "paragraph", "text": "They keep code DRY (Don’t Repeat Yourself), make it easier to read, and let you test small pieces in isolation."}]'::jsonb, '["What a method is", "Parameters vs arguments", "return values", "The static keyword"]'::jsonb, '{"text": "Write a method called Square that takes an int and returns its square.", "cta": "Open exercise →"}'::jsonb, '[{"q": "What does the return keyword do?", "options": ["Ends the whole program", "Sends a value back to the caller", "Declares a variable"], "answer": 1}, {"q": "Values passed into a method are called…", "options": ["parameters", "returns", "loops"], "answer": 0}]'::jsonb, 'Methods.pdf', '1.9 MB', '6 pages', null, 'published'),

  ('object-oriented', 'Object-Oriented Programming', 'Module 4', 'Advanced', '18 min', 'July 2026', 'VisualLearn Team', '[{"type": "paragraph", "text": "Object-Oriented Programming (OOP) models code as objects that bundle data and behavior together. C# is built around this idea."}, {"type": "heading", "text": "Classes and objects"}, {"type": "code", "lang": "Program.cs", "code": "class Dog\n{\n  public string Name;\n  public void Bark()\n  {\n    Console.WriteLine(Name + \" says woof!\");\n  }\n}\n\nDog d = new Dog();\nd.Name = \"Rex\";\nd.Bark();"}, {"type": "heading", "text": "Inheritance"}, {"type": "paragraph", "text": "A class can inherit from another, reusing and extending its members. This reduces duplication and models real-world relationships."}]'::jsonb, '["Classes vs objects", "Fields and methods", "The new keyword", "Inheritance"]'::jsonb, '{"text": "Create a class with one field and one method, then create an instance and call the method.", "cta": "Open exercise →"}'::jsonb, '[{"q": "A class is best described as a…", "options": ["specific object", "blueprint for objects", "type of loop"], "answer": 1}, {"q": "The new keyword…", "options": ["deletes an object", "creates an instance of a class", "defines a method"], "answer": 1}]'::jsonb, 'Object-Oriented Programming.pdf', '2.6 MB', '10 pages', null, 'published'),

  ('collections', 'Collections', 'Module 4', 'Core', '16 min', 'July 2026', 'VisualLearn Team', '[{"type": "paragraph", "text": "Collections store many values together. The List<T> is a flexible, resizable list you’ll use constantly."}, {"type": "heading", "text": "Using a List"}, {"type": "code", "lang": "Program.cs", "code": "List<string> names = new List<string>();\nnames.Add(\"Ada\");\nnames.Add(\"Linus\");\n\nforeach (string n in names)\n{\n  Console.WriteLine(n);\n}"}, {"type": "heading", "text": "Other collections"}, {"type": "paragraph", "text": "Dictionary<K,V> maps keys to values, and arrays have a fixed size. Pick the one that fits your data."}]'::jsonb, '["List<T>", "Add and access items", "foreach loop", "Dictionary<K,V>"]'::jsonb, '{"text": "Build a list of three numbers and print each one doubled.", "cta": "Open exercise →"}'::jsonb, '[{"q": "Which collection grows and shrinks dynamically?", "options": ["array", "List<T>", "int"], "answer": 1}, {"q": "A foreach loop is used to…", "options": ["declare a variable", "iterate over a collection", "return a value"], "answer": 1}]'::jsonb, 'Collections.pdf', '2.1 MB', '8 pages', null, 'published'),

  ('exception-handling', 'Exception Handling', 'Module 5', 'Important', '12 min', 'July 2026', 'VisualLearn Team', '[{"type": "paragraph", "text": "Errors happen. Exception handling lets your program respond gracefully instead of crashing."}, {"type": "heading", "text": "try / catch"}, {"type": "code", "lang": "Program.cs", "code": "try\n{\n  int x = int.Parse(\"abc\");\n}\ncatch (Exception e)\n{\n  Console.WriteLine(\"Oops: \" + e.Message);\n}"}, {"type": "heading", "text": "Why it matters"}, {"type": "paragraph", "text": "Wrapping risky code in try/catch keeps the app running and lets you show friendly error messages to the user."}]'::jsonb, '["What an exception is", "try / catch", "The finally block", "e.Message"]'::jsonb, '{"text": "Wrap a number-parsing operation in try/catch and print the error message if it fails.", "cta": "Open exercise →"}'::jsonb, '[{"q": "Which block runs only if an error occurs?", "options": ["try", "catch", "finally"], "answer": 1}, {"q": "What does catch do?", "options": ["Triggers the error", "Handles the error", "Skips the code"], "answer": 1}]'::jsonb, 'Exception Handling.pdf', '1.7 MB', '6 pages', null, 'published')

on conflict (id) do nothing;
