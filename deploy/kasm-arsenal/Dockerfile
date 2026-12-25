# syntax=docker/dockerfile:1
# SnapIt Arsenal — custom Kasm Workspaces image built from the signed alxTools/TwinDesk fork.
FROM kasmweb/ubuntu-noble-desktop:1.19.0
USER root
ENV HOME=/home/kasm-default-profile \
    STARTUPDIR=/dockerstartup \
    INST_SCRIPTS=/dockerstartup/install \
    DEBIAN_FRONTEND=noninteractive
WORKDIR $HOME
ARG TWINDESK_COMMIT=4798395dd29c244ddacc0d00c7a8ae5a43807d35
ARG TWINDESK_FORK=https://github.com/alxTools/TwinDesk.git
# Runtime libraries for Electron + the native helper toolchain from linux-helper/build.sh.
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      ca-certificates git curl nodejs npm \
      build-essential pkg-config libpam0g-dev \
      libx11-dev libxi-dev libxtst-dev libxrandr-dev libxfixes-dev libxext-dev libglib2.0-dev \
      libnss3 libnspr4 libatk1.0-0t64 libatk-bridge2.0-0t64 libcups2t64 libgtk-3-0t64 \
      libgbm1 libdrm2 libasound2t64 libxss1 libxshmfence1 libsecret-1-0 libnotify4 \
      xdg-utils librsvg2-bin xfce4-terminal xdotool wmctrl \
 && rm -rf /var/lib/apt/lists/*
# Exact fork commit — never upstream. The build fails if the checkout does not match.
# Electron 44 requires Node >=22.12; Ubuntu noble ships Node 18 apt packages.
# Install the checksum-verified official Node 22 binary before npm/Electron.
RUN NodeVersion=22.24.0 \
 && curl -fsSLo "/tmp/node-v${NodeVersion}-linux-x64.tar.gz" "https://nodejs.org/dist/v${NodeVersion}/node-v${NodeVersion}-linux-x64.tar.gz" \
 && curl -fsSLo /tmp/node.SHASUMS256.txt "https://nodejs.org/dist/v${NodeVersion}/SHASUMS256.txt" \
 && (cd /tmp && grep " node-v${NodeVersion}-linux-x64.tar.gz$" node.SHASUMS256.txt | sha256sum -c -) \
 && tar -xzf "/tmp/node-v${NodeVersion}-linux-x64.tar.gz" -C /usr/local --strip-components=1 --no-same-owner \
 && rm -f "/tmp/node-v${NodeVersion}-linux-x64.tar.gz" /tmp/node.SHASUMS256.txt \
 && which node && node --version && npm --version

RUN mkdir -p /opt/snapit/arsenal/forks/TwinDesk \
 && git init -q /opt/snapit/arsenal/forks/TwinDesk \
 && git -C /opt/snapit/arsenal/forks/TwinDesk remote add origin "$TWINDESK_FORK" \
 && git -C /opt/snapit/arsenal/forks/TwinDesk fetch --depth 1 origin "$TWINDESK_COMMIT" \
 && git -C /opt/snapit/arsenal/forks/TwinDesk checkout --detach FETCH_HEAD \
 && test "$(git -C /opt/snapit/arsenal/forks/TwinDesk rev-parse HEAD)" = "$TWINDESK_COMMIT" \
 && test "$(git -C /opt/snapit/arsenal/forks/TwinDesk remote get-url origin)" = "$TWINDESK_FORK" \
 && node -e 'const p=require("/opt/snapit/arsenal/forks/TwinDesk/linux/package.json"); console.log(p.productName+" "+p.version)' \
 && cd /opt/snapit/arsenal/forks/TwinDesk/linux \
 && if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi \
 # Electron 44 ships the installer as the install-electron bin instead of a postinstall hook.
 # Run that bundled script explicitly; the executable assertion below still gates the build.
 && node node_modules/electron/install.js \
 && npm run build:helper \
 && echo "SNAPIT_CHECK electron" && test -x node_modules/electron/dist/electron \
 && echo "SNAPIT_CHECK helper-main" && test -x ../linux-helper/bin/macshare-linuxhelper \
 && echo "SNAPIT_CHECK helper-multi" && test -x ../linux-helper/bin/macshare-linuxhelper-multi \
 && echo "SNAPIT_CHECK helper-wifiap" && test -x ../linux-helper/bin/twindesk-wifiap \
 && echo "SNAPIT_CHECK helper-vcam" && test -x ../linux-helper/bin/twindesk-vcam \
 && echo "SNAPIT_CHECK helper-pad" && test -x ../linux-helper/bin/twindesk-pad \
 && echo "SNAPIT_TWIN_READY"
# Operator shell: dependency-free Electron app. Electron binary is the one installed from the fork.
COPY package.json manifest.json main.cjs preload.cjs /opt/snapit/arsenal/
COPY ui /opt/snapit/arsenal/ui
COPY scripts /opt/snapit/arsenal/scripts
COPY brand /opt/snapit/arsenal/brand
RUN chmod 755 /opt/snapit/arsenal/scripts/* /opt/snapit/arsenal/brand/snapit-arsenal.desktop \
 && ln -sf /opt/snapit/arsenal/scripts/snapit-arsenal /usr/local/bin/snapit-arsenal \
 && ln -sf /opt/snapit/arsenal/scripts/launch-twindesk.sh /usr/local/bin/snapit-open-twindesk \
 && install -Dm755 /opt/snapit/arsenal/scripts/kasm-custom-startup.sh $STARTUPDIR/custom_startup.sh \
 && install -Dm644 /opt/snapit/arsenal/brand/snapit-arsenal.desktop /usr/share/applications/snapit-arsenal.desktop \
 && install -Dm644 /opt/snapit/arsenal/brand/snapit-arsenal.desktop "$HOME/Desktop/snapit-arsenal.desktop" \
 && install -d /usr/share/backgrounds \
 && rsvg-convert -w 1920 -h 1080 /opt/snapit/arsenal/brand/wallpaper.svg -o /usr/share/backgrounds/bg_default.png \
 && chown -R 1000:0 /opt/snapit/arsenal "$HOME" \
 && chmod 700 /opt/snapit/arsenal/forks/TwinDesk
USER 1000
# Kasm starts the container through its normal entrypoint. custom_startup.sh opens SnapIt Arsenal once the desktop is ready.
