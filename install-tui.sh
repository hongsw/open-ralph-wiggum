#!/bin/bash

# Ralph TUI Installation Script
# Installs ralph-tui and ralph-dashboard commands globally using bun

set -e

echo "🐽 Installing Ralph Wiggum TUI..."

# Check for bun
if ! command -v bun &> /dev/null; then
    echo "Error: bun is required but not installed."
    echo "Install bun: curl -fsSL https://bun.sh/install | bash"
    exit 1
fi

# Get the directory where this script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Install dependencies
echo "📦 Installing dependencies..."
cd "$SCRIPT_DIR"
bun install

# Build the project
echo "🔨 Building ralph-tui..."
bun build ralph-tui.ts --outdir bin --target bun --entry-naming '[name].js'

echo "🔨 Building ralph-dashboard..."
bun build ralph-dashboard.ts --outdir bin --target bun --entry-naming '[name].js'

# Create bin directory in user's path
BIN_DIR="$HOME/.bun/bin"
mkdir -p "$BIN_DIR"

# Link the built files directly
ln -sf "$SCRIPT_DIR/bin/ralph-tui.js" "$BIN_DIR/ralph-tui.js"
ln -sf "$SCRIPT_DIR/bin/ralph-dashboard.js" "$BIN_DIR/ralph-dashboard.js"

# Create wrapper for ralph-tui
cat > "$BIN_DIR/ralph-tui" << EOF
#!/bin/bash
exec bun "$SCRIPT_DIR/bin/ralph-tui.js" "\$@"
EOF
chmod +x "$BIN_DIR/ralph-tui"

# Create wrapper for ralph-dashboard
cat > "$BIN_DIR/ralph-dashboard" << EOF
#!/bin/bash
exec bun "$SCRIPT_DIR/bin/ralph-dashboard.js" "\$@"
EOF
chmod +x "$BIN_DIR/ralph-dashboard"

echo ""
echo "✅ Ralph TUI installed successfully!"
echo ""
echo "Commands installed:"
echo "  ralph-tui       - CLI mode for batch/automated runs"
echo "  ralph-dashboard - Interactive TUI dashboard"
echo ""
echo "Usage:"
echo "  ralph-tui \"Your task\" [options]"
echo "  ralph-dashboard                    # Interactive mode"
echo "  ralph-dashboard -s SPEC.md         # Load spec file"
echo "  ralph-dashboard -p \"Fix bug\"       # Direct prompt"
echo ""
echo "Run 'ralph-tui --help' or 'ralph-dashboard --help' for more options."
