# 🏺 Immutable Provenance Tracking for Artifacts

Welcome to a revolutionary blockchain solution for combating the illegal trade of antiquities! This project uses the Stacks blockchain and Clarity smart contracts to create an immutable ledger of artifact provenance, enabling transparent ownership histories, authenticity verification, and secure transfers to prevent looting and black-market sales.

## ✨ Features

🔒 Immutable recording of artifact provenance and ownership history  
📜 Tokenization of physical artifacts as NFTs for digital representation  
✅ Expert verification and certification processes  
🚫 Blacklist for reported stolen or looted items  
🔄 Secure ownership transfers with multi-signature approvals  
📊 Queryable database for provenance checks by authorities, museums, and buyers  
🛡️ Dispute resolution mechanism to handle ownership claims  
🌍 Integration with global databases for cross-verification (off-chain oracles can be added)  

## 🛠 How It Works

This project leverages 8 Clarity smart contracts to build a robust ecosystem for artifact tracking. Here's a high-level overview of the contracts involved:  
1. **ArtifactRegistry.clar**: Handles initial registration of artifacts with unique hashes, metadata (e.g., origin, age, description), and initial owner details.  
2. **ProvenanceLog.clar**: Logs all historical events for an artifact, such as discoveries, excavations, and transfers, ensuring immutability.  
3. **OwnershipTransfer.clar**: Manages secure transfers of ownership, requiring approvals from current owners and optionally experts.  
4. **VerificationAuthority.clar**: Allows certified experts (e.g., archaeologists, museums) to verify and endorse artifact authenticity.  
5. **BlacklistRegistry.clar**: Maintains a list of reported stolen artifacts, preventing their trade within the system.  
6. **DisputeResolution.clar**: Facilitates on-chain disputes over ownership, with voting or arbitration by trusted parties.  
7. **NFTTokenizer.clar**: Mints NFTs representing physical artifacts, linking digital tokens to real-world items for easier tracking.  
8. **QueryInterface.clar**: Provides read-only functions to query provenance, ownership, and verification status without modifying state.  

**For Artifact Owners (e.g., Museums or Collectors)**  
- Generate a unique hash (e.g., SHA-256) of the artifact's details and photos.  
- Call the `register-artifact` function in ArtifactRegistry.clar with the hash, metadata, and proof of ownership.  
- Use OwnershipTransfer.clar to transfer custody securely, updating the ProvenanceLog.clar automatically.  

**For Experts and Verifiers**  
- Register as an authority via VerificationAuthority.clar.  
- Call `verify-artifact` to add endorsements, which are logged immutably.  
- Use QueryInterface.clar to check full provenance history and detect any red flags like blacklisted status.  

**For Authorities and Buyers**  
- Report stolen items to BlacklistRegistry.clar for global flagging.  
- Before purchase, verify via `get-provenance-details` in QueryInterface.clar to ensure legitimacy.  
- In case of disputes, initiate a claim in DisputeResolution.clar for on-chain resolution.  

That's it! This system empowers stakeholders to fight illegal antiquities trade by providing transparent, tamper-proof records, reducing fraud and promoting ethical collecting.