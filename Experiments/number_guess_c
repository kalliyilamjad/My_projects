#include <stdio.h>

int main() {
    int secret = 7;
    int guess = 0;

    printf("Guess the secret number (1 to 10): ");

    while (guess != secret) {
        scanf("%d", &guess);

        if (guess < secret) {
            printf("Too low! Try again: ");
        } else if (guess > secret) {
            printf("Too high! Try again: ");
        } else {
            printf("You got it!\n");
        }
    }

    return 0;
}
