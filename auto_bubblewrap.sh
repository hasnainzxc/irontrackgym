#!/bin/bash
cd dist
expect << EOF
spawn bubblewrap init --manifest=http://localhost:8080/manifest.json
expect "Do you want Bubblewrap to install the JDK (recommended)?"
send "n\r"
expect "Path to your existing JDK 17:"
send "/usr/lib/jvm/java-25-openjdk\r"
expect eof
EOF