# Deployment metadata

`scripts/release.ps1` creates `bradbury.json` after a successful deployment. The file contains only public identifiers: RPC, chain ID, deployer address, contract address, transaction hash, explorer URLs, timestamp, and source repository. Never store a private key or seed phrase here.
