# 🚀 Dinarz Easy Mining Guide

## Quick Start (3 Steps!)

### 1️⃣ Start Mining Pool
```bash
cd mining
./easy-mining-setup.sh
```
Choose option 1 to start the pool.

### 2️⃣ Connect Your Devices

#### 📱 **From Phone/Tablet:**
1. Open your browser
2. Go to: `http://YOUR_COMPUTER_IP:8337/miner`
3. Tap "Start Mining"!

#### 💻 **From Another Computer:**
Same as above! Just use your main computer's IP address.

### 3️⃣ Find Your Computer's IP
The setup script shows this automatically, but you can also:
- **Mac**: System Preferences → Network
- **Windows**: Run `ipconfig` in Command Prompt
- **Linux**: Run `ip addr` in Terminal

---

## 🎯 One-Click Mining

### Mobile Optimized Version
For phones, use: `http://YOUR_COMPUTER_IP:8337/miner/mobile.html`
- Big button interface
- Battery-friendly
- Works in background

### Desktop Web Mining
Use: `http://YOUR_COMPUTER_IP:8337/miner`
- Full dashboard
- Real-time stats
- Multi-thread support

---

## 🔧 Advanced Options

### Using Mining Software

**For NVIDIA GPUs:**
```bash
ccminer -a kawpow -o stratum+tcp://YOUR_IP:3333 -u YOUR_WALLET.gpu1 -p x
```

**For AMD GPUs:**
```bash
sgminer -k kawpow -o stratum+tcp://YOUR_IP:3333 -u YOUR_WALLET.amd1 -p x
```

**For CPU:**
```bash
cpuminer -a kawpow -o stratum+tcp://YOUR_IP:3333 -u YOUR_WALLET.cpu1 -p x
```

### Pool Configuration
- **Port**: 3333 (Stratum)
- **Web Dashboard**: 8337
- **Default Fee**: 1%
- **Min Payout**: 10 DNZ

---

## 📊 Monitor Your Mining

### Dashboard URL
`http://YOUR_COMPUTER_IP:8337/api/mining/stats`

Shows:
- Total hashrate
- Active miners
- Shares submitted
- Blocks found

### Individual Miner Stats
Each connected device shows:
- Hashrate
- Accepted shares
- Connection time
- Earnings estimate

---

## 🆘 Troubleshooting

### Can't Connect?
1. **Check Firewall**: Allow ports 3333 & 8337
2. **Same Network**: Ensure devices are on same WiFi
3. **Correct IP**: Use local IP (192.168.x.x), not public

### Low Hashrate?
- Web mining is slower than native apps
- Reduce browser tabs
- Close other apps
- Use dedicated mining software for best results

### Mining Not Starting?
1. Check if pool is running: `./easy-mining-setup.sh`
2. Verify blockchain is running
3. Try refreshing the page
4. Check browser console for errors

---

## 🌐 Remote Mining (Internet)

### Enable External Access
1. **Port Forward** on your router:
   - Port 3333 (TCP) → Your computer
   - Port 8337 (TCP) → Your computer

2. **Get Public IP**:
   ```bash
   curl ifconfig.me
   ```

3. **Share with friends**:
   - Web: `http://YOUR_PUBLIC_IP:8337/miner`
   - Stratum: `stratum+tcp://YOUR_PUBLIC_IP:3333`

### Security Tips
- Use strong wallet addresses
- Monitor connected miners
- Set up firewall rules
- Consider VPN for remote access

---

## 💰 Wallet Setup

### Quick Wallet
The setup script can create one:
```bash
./easy-mining-setup.sh
# Choose option 4
```

### Import Existing
Enter your Dinarz wallet address in the web miner.

### Guest Mode
Web miner works without a wallet (guest mode) for testing.

---

## 📱 Mobile App (Coming Soon)

We're developing native apps for:
- iOS (TestFlight beta)
- Android (APK available)

Stay tuned for updates!

---

## 🎮 Fun Features

### Mining Competition
- Leaderboard at `/miner/leaderboard`
- Daily/weekly prizes
- Team mining modes

### Achievements
- First share milestone
- 24-hour mining streak
- Block finder bonus

---

## Need Help?

- **Discord**: discord.gg/dinarz
- **Telegram**: t.me/dinarzminers
- **Email**: mining@dinarz.network

Happy Mining! ⛏️💰