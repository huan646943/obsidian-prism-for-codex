// SPDX-License-Identifier: GPL-3.0-only
#include <stdio.h>
#include <string.h>
#include <unistd.h>

int main(int argc, char *argv[]) {
    if (argc != 5 || argv[1][0] != '/' || strcmp(argv[2], "--watch") != 0) {
        return 64;
    }

    // Keep the launchd PID and signal handling when entering the current release.
    execv(argv[1], argv + 1);
    perror("Prism for Codex watcher");
    return 1;
}
