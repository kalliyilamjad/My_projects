import tkinter as tk


class CalculatorApp:
    def __init__(self, root):
        self.root = root
        self.root.title("Calculator")
        self.root.geometry("340x520")
        self.root.resizable(False, False)
        self.root.configure(bg="#1c1c1e")

        self.expression = ""
        self.just_evaluated = False

        # Display Frame
        display_frame = tk.Frame(root, bg="#1c1c1e", padx=16, pady=20)
        display_frame.pack(fill="both", expand=True)

        self.history_label = tk.Label(
            display_frame,
            text="",
            anchor="e",
            bg="#1c1c1e",
            fg="#8e8e93",
            font=("Segoe UI", 14),
        )
        self.history_label.pack(fill="x", pady=(10, 4))

        self.display_label = tk.Label(
            display_frame,
            text="0",
            anchor="e",
            bg="#1c1c1e",
            fg="#ffffff",
            font=("Segoe UI", 42, "bold"),
        )
        self.display_label.pack(fill="x")

        # Buttons Frame
        btn_frame = tk.Frame(root, bg="#1c1c1e", padx=12, pady=12)
        btn_frame.pack(fill="both", expand=True)

        buttons = [
            ("C", 0, 0, "func"), ("⌫", 0, 1, "func"), ("%", 0, 2, "func"), ("÷", 0, 3, "op"),
            ("7", 1, 0, "num"),  ("8", 1, 1, "num"),  ("9", 1, 2, "num"),  ("×", 1, 3, "op"),
            ("4", 2, 0, "num"),  ("5", 2, 1, "num"),  ("6", 2, 2, "num"),  ("-", 2, 3, "op"),
            ("1", 3, 0, "num"),  ("2", 3, 1, "num"),  ("3", 3, 2, "num"),  ("+", 3, 3, "op"),
            ("±", 4, 0, "num"),  ("0", 4, 1, "num"),  (".", 4, 2, "num"),  ("=", 4, 3, "eq"),
        ]

        colors = {
            "num":  ("#333336", "#48484a", "#ffffff"),
            "func": ("#a5a5a5", "#c7c7cc", "#000000"),
            "op":   ("#ff9f0a", "#ffb340", "#ffffff"),
            "eq":   ("#ff9f0a", "#ffb340", "#ffffff"),
        }

        for r in range(5):
            btn_frame.rowconfigure(r, weight=1)
        for c in range(4):
            btn_frame.columnconfigure(c, weight=1)

        for text, row, col, kind in buttons:
            bg, active_bg, fg = colors[kind]
            btn = tk.Button(
                btn_frame,
                text=text,
                font=("Segoe UI", 18, "bold"),
                bg=bg,
                fg=fg,
                activebackground=active_bg,
                activeforeground=fg,
                bd=0,
                highlightthickness=0,
                cursor="hand2",
                command=lambda t=text: self.on_press(t),
            )
            btn.grid(row=row, column=col, sticky="nsew", padx=5, pady=5)

        self.bind_keys()

    def bind_keys(self):
        self.root.bind("<Return>", lambda e: self.on_press("="))
        self.root.bind("<BackSpace>", lambda e: self.on_press("⌫"))
        self.root.bind("<Escape>", lambda e: self.on_press("C"))
        for key in "0123456789.+-":
            self.root.bind(key, lambda e, k=key: self.on_press(k))
        self.root.bind("*", lambda e: self.on_press("×"))
        self.root.bind("/", lambda e: self.on_press("÷"))
        self.root.bind("%", lambda e: self.on_press("%"))

    def on_press(self, value):
        if value == "C":
            self.expression = ""
            self.history_label.config(text="")
            self.update_display("0")
            self.just_evaluated = False
            return

        if value == "⌫":
            if self.just_evaluated:
                self.expression = ""
                self.just_evaluated = False
            else:
                self.expression = self.expression[:-1]
            self.update_display(self.expression or "0")
            return

        if value == "±":
            if self.expression.startswith("-"):
                self.expression = self.expression[1:]
            elif self.expression:
                self.expression = "-" + self.expression
            self.update_display(self.expression or "0")
            return

        if value == "%":
            try:
                res = self.safe_eval(self.expression) / 100
                self.expression = self.format_result(res)
                self.update_display(self.expression)
            except Exception:
                self.show_error()
            return

        if value == "=":
            if not self.expression:
                return
            try:
                res = self.safe_eval(self.expression)
                formatted = self.format_result(res)
                self.history_label.config(text=f"{self.expression} =")
                self.expression = formatted
                self.update_display(formatted)
                self.just_evaluated = True
            except ZeroDivisionError:
                self.show_error("Can't divide by 0")
            except Exception:
                self.show_error()
            return

        # Reset if starting a new number right after "="
        if self.just_evaluated and value in "0123456789.":
            self.expression = ""
            self.history_label.config(text="")
        self.just_evaluated = False

        # Prevent duplicate consecutive operators
        if value in "+-×÷" and self.expression and self.expression[-1] in "+-×÷":
            self.expression = self.expression[:-1] + value
        else:
            self.expression += value

        self.update_display(self.expression)

    def safe_eval(self, expr):
        cleaned = expr.replace("×", "*").replace("÷", "/")
        if not all(ch in "0123456789.+-*/() " for ch in cleaned):
            raise ValueError("Invalid character")
        return eval(cleaned, {"__builtins__": None}, {})

    def format_result(self, value):
        if isinstance(value, float) and value.is_integer():
            return str(int(value))
        return f"{value:.10g}"

    def update_display(self, text):
        font_size = 42 if len(text) <= 9 else (30 if len(text) <= 14 else 22)
        self.display_label.config(text=text, font=("Segoe UI", font_size, "bold"))

    def show_error(self, message="Error"):
        self.expression = ""
        self.history_label.config(text="")
        self.display_label.config(text=message, font=("Segoe UI", 24, "bold"))
        self.just_evaluated = False


if __name__ == "__main__":
    root = tk.Tk()
    CalculatorApp(root)
    root.mainloop()
