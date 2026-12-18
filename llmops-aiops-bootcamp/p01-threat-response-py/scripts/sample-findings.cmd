REM Trojan / malware activity
aws guardduty create-sample-findings --detector-id <Your Detector ID> --finding-types "Trojan:EC2/BlackholeTraffic"

REM Recon / port scan
aws guardduty create-sample-findings --detector-id <Your Detector ID> --finding-types "Recon:EC2/Portscan"

REM Unauthorized access (Tor client)
aws guardduty create-sample-findings --detector-id <Your Detector ID> --finding-types "UnauthorizedAccess:EC2/TorClient"

REM Cryptocurrency mining
aws guardduty create-sample-findings --detector-id <Your Detector ID> --finding-types "CryptoCurrency:EC2/BitcoinTool.B"

REM Backdoor / command and control
aws guardduty create-sample-findings --detector-id <Your Detector ID> --finding-types "Backdoor:EC2/C&CActivity.B"

REM Bonus: several threats at once
aws guardduty create-sample-findings --detector-id <Your Detector ID> --finding-types "Recon:EC2/Portscan" "Trojan:EC2/BlackholeTraffic" "UnauthorizedAccess:EC2/TorClient"
