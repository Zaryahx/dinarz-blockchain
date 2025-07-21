#!/bin/bash

# Dinarz Blockchain Backup and Restore Script
# Provides comprehensive backup and recovery procedures for production deployment

set -e

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

# Configuration
PROJECT_DIR="/opt/dinarz-testnet"
BACKUP_DIR="/opt/dinarz-backups"
S3_BUCKET=""
RETENTION_DAYS=30

# Functions
log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}"
}

warn() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING: $1${NC}"
}

error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR: $1${NC}"
    exit 1
}

info() {
    echo -e "${BLUE}[INFO] $1${NC}"
}

# Show usage
show_usage() {
    echo "Dinarz Blockchain Backup and Restore Utility"
    echo ""
    echo "Usage: $0 [COMMAND] [OPTIONS]"
    echo ""
    echo "Commands:"
    echo "  backup          Create a full backup"
    echo "  restore         Restore from backup"
    echo "  list            List available backups"
    echo "  cleanup         Clean old backups"
    echo "  verify          Verify backup integrity"
    echo "  schedule        Setup automated backups"
    echo ""
    echo "Options:"
    echo "  --full          Full backup (default)"
    echo "  --data-only     Backup only blockchain data"
    echo "  --config-only   Backup only configuration"
    echo "  --exclude-logs  Exclude log files"
    echo "  --compress      Compress backup (default)"
    echo "  --encrypt       Encrypt backup with GPG"
    echo "  --s3            Upload to S3"
    echo "  --file BACKUP   Specific backup file to restore"
    echo "  --verify        Verify backup after creation"
    echo "  --retention N   Keep N days of backups (default: 30)"
    echo ""
    echo "Examples:"
    echo "  $0 backup --full --compress --s3"
    echo "  $0 restore --file backup-20231201-120000.tar.gz"
    echo "  $0 cleanup --retention 7"
}

# Create backup
create_backup() {
    local backup_type=${1:-"full"}
    local backup_name="dinarz-backup-$(date +%Y%m%d-%H%M%S)"
    local backup_file="$BACKUP_DIR/${backup_name}.tar.gz"
    
    log "Creating $backup_type backup: $backup_name"
    
    # Create backup directory if it doesn't exist
    mkdir -p "$BACKUP_DIR"
    
    # Stop services for consistent backup
    if [[ "$backup_type" == "full" ]]; then
        log "Stopping services for consistent backup..."
        docker-compose -f "$PROJECT_DIR/docker-compose.production.yml" stop
        sleep 10
    fi
    
    # Determine what to backup
    local backup_items=""
    case $backup_type in
        "full")
            backup_items="data/ logs/ .env wallets/ docker-compose.production.yml nginx/ monitoring/"
            ;;
        "data-only")
            backup_items="data/"
            ;;
        "config-only")
            backup_items=".env wallets/ docker-compose.production.yml nginx/ monitoring/"
            ;;
    esac
    
    # Add exclude options
    local exclude_opts=""
    if [[ "$EXCLUDE_LOGS" == "true" ]]; then
        exclude_opts="--exclude='logs/*'"
    fi
    
    # Create backup
    log "Creating backup archive..."
    cd "$PROJECT_DIR"
    eval "tar czf '$backup_file' $exclude_opts $backup_items"
    
    # Create metadata file
    cat > "${backup_file%.tar.gz}.meta" << EOF
{
  "backup_name": "$backup_name",
  "backup_type": "$backup_type",
  "created_at": "$(date -Iseconds)",
  "size_bytes": $(stat -c%s "$backup_file"),
  "files_included": "$backup_items",
  "excluded_logs": "$EXCLUDE_LOGS",
  "compressed": true,
  "encrypted": "$ENCRYPT_BACKUP",
  "hostname": "$(hostname)",
  "blockchain_versions": {
    "pow_height": $(curl -s http://localhost:8334/info | jq -r '.height // "unknown"' 2>/dev/null || echo "unknown"),
    "pos_height": $(curl -s http://localhost:9334/info | jq -r '.height // "unknown"' 2>/dev/null || echo "unknown")
  }
}
EOF
    
    # Encrypt if requested
    if [[ "$ENCRYPT_BACKUP" == "true" ]]; then
        log "Encrypting backup..."
        gpg --symmetric --cipher-algo AES256 --output "${backup_file}.gpg" "$backup_file"
        rm "$backup_file"
        backup_file="${backup_file}.gpg"
    fi
    
    # Restart services
    if [[ "$backup_type" == "full" ]]; then
        log "Restarting services..."
        docker-compose -f "$PROJECT_DIR/docker-compose.production.yml" start
        sleep 30
    fi
    
    # Verify backup if requested
    if [[ "$VERIFY_BACKUP" == "true" ]]; then
        verify_backup "$backup_file"
    fi
    
    # Upload to S3 if configured
    if [[ "$UPLOAD_S3" == "true" && -n "$S3_BUCKET" ]]; then
        upload_to_s3 "$backup_file"
    fi
    
    # Create symlink to latest backup
    ln -sf "$backup_file" "$BACKUP_DIR/latest-backup.tar.gz"
    
    local backup_size=$(du -h "$backup_file" | cut -f1)
    log "Backup completed: $backup_file ($backup_size)"
    
    # Log backup completion
    echo "$(date -Iseconds) BACKUP_CREATED $backup_file $backup_size" >> "$BACKUP_DIR/backup.log"
}

# Restore from backup
restore_backup() {
    local backup_file="$1"
    
    if [[ ! -f "$backup_file" ]]; then
        error "Backup file not found: $backup_file"
    fi
    
    log "Starting restore from: $backup_file"
    
    # Verify backup integrity first
    verify_backup "$backup_file"
    
    # Create pre-restore backup
    log "Creating pre-restore backup..."
    create_backup "full"
    
    # Stop all services
    log "Stopping all services..."
    docker-compose -f "$PROJECT_DIR/docker-compose.production.yml" down
    
    # Backup current state
    if [[ -d "$PROJECT_DIR/data" ]]; then
        log "Backing up current data..."
        mv "$PROJECT_DIR/data" "$PROJECT_DIR/data.pre-restore-$(date +%Y%m%d-%H%M%S)"
    fi
    
    # Extract backup
    log "Extracting backup..."
    cd "$PROJECT_DIR"
    
    if [[ "$backup_file" == *.gpg ]]; then
        log "Decrypting backup..."
        gpg --decrypt "$backup_file" | tar xzf -
    else
        tar xzf "$backup_file"
    fi
    
    # Set proper permissions
    log "Setting permissions..."
    chown -R dinarz:dinarz "$PROJECT_DIR"
    chmod 600 "$PROJECT_DIR/.env"
    chmod 600 "$PROJECT_DIR/wallets/"*.json 2>/dev/null || true
    
    # Restart services
    log "Starting services..."
    docker-compose -f "$PROJECT_DIR/docker-compose.production.yml" up -d
    
    # Wait for services to start
    log "Waiting for services to initialize..."
    sleep 60
    
    # Verify restoration
    verify_restoration
    
    log "Restore completed successfully"
    
    # Log restore completion
    echo "$(date -Iseconds) RESTORE_COMPLETED $backup_file" >> "$BACKUP_DIR/backup.log"
}

# List available backups
list_backups() {
    log "Available backups in $BACKUP_DIR:"
    echo ""
    
    if [[ ! -d "$BACKUP_DIR" ]]; then
        warn "Backup directory does not exist"
        return
    fi
    
    local backups=$(find "$BACKUP_DIR" -name "dinarz-backup-*.tar.gz*" -o -name "dinarz-backup-*.tar.gz.gpg" | sort -r)
    
    if [[ -z "$backups" ]]; then
        warn "No backups found"
        return
    fi
    
    printf "%-25s %-15s %-10s %-20s\n" "BACKUP NAME" "SIZE" "TYPE" "CREATED"
    printf "%-25s %-15s %-10s %-20s\n" "-----------" "----" "----" "-------"
    
    for backup in $backups; do
        local basename=$(basename "$backup")
        local size=$(du -h "$backup" 2>/dev/null | cut -f1 || echo "unknown")
        local meta_file="${backup%.tar.gz*}.meta"
        local backup_type="unknown"
        local created="unknown"
        
        if [[ -f "$meta_file" ]]; then
            backup_type=$(jq -r '.backup_type // "unknown"' "$meta_file" 2>/dev/null || echo "unknown")
            created=$(jq -r '.created_at // "unknown"' "$meta_file" 2>/dev/null | cut -d'T' -f1 || echo "unknown")
        fi
        
        printf "%-25s %-15s %-10s %-20s\n" "$basename" "$size" "$backup_type" "$created"
    done
    
    echo ""
    if [[ -L "$BACKUP_DIR/latest-backup.tar.gz" ]]; then
        local latest=$(readlink "$BACKUP_DIR/latest-backup.tar.gz")
        info "Latest backup: $(basename "$latest")"
    fi
}

# Verify backup integrity
verify_backup() {
    local backup_file="$1"
    
    log "Verifying backup: $backup_file"
    
    if [[ ! -f "$backup_file" ]]; then
        error "Backup file not found: $backup_file"
    fi
    
    # Check file size
    local size=$(stat -c%s "$backup_file")
    if [[ $size -eq 0 ]]; then
        error "Backup file is empty"
    fi
    
    # Test archive integrity
    if [[ "$backup_file" == *.gpg ]]; then
        log "Testing encrypted archive..."
        if ! gpg --decrypt "$backup_file" | tar tzf - >/dev/null 2>&1; then
            error "Backup archive is corrupted or cannot be decrypted"
        fi
    else
        log "Testing archive integrity..."
        if ! tar tzf "$backup_file" >/dev/null 2>&1; then
            error "Backup archive is corrupted"
        fi
    fi
    
    # Verify metadata
    local meta_file="${backup_file%.tar.gz*}.meta"
    if [[ -f "$meta_file" ]]; then
        log "Verifying metadata..."
        if ! jq . "$meta_file" >/dev/null 2>&1; then
            warn "Metadata file is corrupted"
        fi
    fi
    
    log "Backup verification passed ✅"
}

# Verify restoration
verify_restoration() {
    log "Verifying restoration..."
    
    # Check if services are running
    local services=("pow-chain" "pos-chain" "bridge" "dashboard-backend")
    
    for service in "${services[@]}"; do
        log "Checking $service..."
        if ! docker ps | grep -q "dinarz-$service"; then
            error "$service is not running after restoration"
        fi
        
        # Wait for service to be ready
        local retries=30
        while [[ $retries -gt 0 ]]; do
            if curl -f "http://localhost:$(get_service_port $service)/health" >/dev/null 2>&1 || \
               curl -f "http://localhost:$(get_service_port $service)/info" >/dev/null 2>&1; then
                log "$service is healthy ✅"
                break
            fi
            retries=$((retries - 1))
            sleep 2
        done
        
        if [[ $retries -eq 0 ]]; then
            warn "$service may not be fully ready"
        fi
    done
    
    log "Restoration verification completed ✅"
}

# Get service port
get_service_port() {
    case $1 in
        "pow-chain") echo "8334" ;;
        "pos-chain") echo "9334" ;;
        "bridge") echo "8335" ;;
        "dashboard-backend") echo "8336" ;;
        *) echo "8080" ;;
    esac
}

# Upload to S3
upload_to_s3() {
    local backup_file="$1"
    
    if [[ -z "$S3_BUCKET" ]]; then
        warn "S3_BUCKET not configured, skipping upload"
        return
    fi
    
    log "Uploading to S3: s3://$S3_BUCKET/$(basename "$backup_file")"
    
    if command -v aws >/dev/null; then
        aws s3 cp "$backup_file" "s3://$S3_BUCKET/"
        aws s3 cp "${backup_file%.tar.gz*}.meta" "s3://$S3_BUCKET/" 2>/dev/null || true
        log "Upload to S3 completed ✅"
    else
        warn "AWS CLI not installed, cannot upload to S3"
    fi
}

# Cleanup old backups
cleanup_backups() {
    local retention_days=${1:-$RETENTION_DAYS}
    
    log "Cleaning up backups older than $retention_days days..."
    
    # Local cleanup
    find "$BACKUP_DIR" -name "dinarz-backup-*.tar.gz*" -mtime +$retention_days -delete
    find "$BACKUP_DIR" -name "dinarz-backup-*.meta" -mtime +$retention_days -delete
    
    # S3 cleanup
    if [[ -n "$S3_BUCKET" ]] && command -v aws >/dev/null; then
        log "Cleaning up S3 backups..."
        aws s3 ls "s3://$S3_BUCKET/" --recursive | \
        awk '$1 < "'$(date -d "$retention_days days ago" +%Y-%m-%d)'" {print $4}' | \
        while read file; do
            aws s3 rm "s3://$S3_BUCKET/$file"
        done
    fi
    
    log "Cleanup completed ✅"
}

# Schedule automated backups
schedule_backups() {
    log "Setting up automated backup schedule..."
    
    # Create backup script
    cat > /usr/local/bin/dinarz-backup << 'EOF'
#!/bin/bash
cd /opt/dinarz-testnet
./scripts/backup-restore.sh backup --full --compress --verify --s3
./scripts/backup-restore.sh cleanup --retention 30
EOF
    
    chmod +x /usr/local/bin/dinarz-backup
    
    # Add to crontab
    local cron_schedule="0 2 * * *"  # Daily at 2 AM
    
    # Remove existing entry
    crontab -l 2>/dev/null | grep -v "dinarz-backup" | crontab -
    
    # Add new entry
    (crontab -l 2>/dev/null; echo "$cron_schedule /usr/local/bin/dinarz-backup >> /var/log/dinarz-backup.log 2>&1") | crontab -
    
    log "Automated backups scheduled (daily at 2 AM) ✅"
}

# Parse arguments
parse_args() {
    COMMAND=""
    BACKUP_TYPE="full"
    EXCLUDE_LOGS=false
    ENCRYPT_BACKUP=false
    UPLOAD_S3=false
    VERIFY_BACKUP=false
    BACKUP_FILE=""
    
    while [[ $# -gt 0 ]]; do
        case $1 in
            backup|restore|list|cleanup|verify|schedule)
                COMMAND="$1"
                shift
                ;;
            --full)
                BACKUP_TYPE="full"
                shift
                ;;
            --data-only)
                BACKUP_TYPE="data-only"
                shift
                ;;
            --config-only)
                BACKUP_TYPE="config-only"
                shift
                ;;
            --exclude-logs)
                EXCLUDE_LOGS=true
                shift
                ;;
            --encrypt)
                ENCRYPT_BACKUP=true
                shift
                ;;
            --s3)
                UPLOAD_S3=true
                shift
                ;;
            --verify)
                VERIFY_BACKUP=true
                shift
                ;;
            --file)
                BACKUP_FILE="$2"
                shift 2
                ;;
            --retention)
                RETENTION_DAYS="$2"
                shift 2
                ;;
            --help)
                show_usage
                exit 0
                ;;
            *)
                error "Unknown option: $1"
                ;;
        esac
    done
}

# Main function
main() {
    echo -e "${BLUE}"
    echo "╔══════════════════════════════════════════════╗"
    echo "║        Dinarz Blockchain Backup Utility     ║"
    echo "╚══════════════════════════════════════════════╝"
    echo -e "${NC}"
    
    # Load configuration if exists
    if [[ -f "$PROJECT_DIR/.env" ]]; then
        source "$PROJECT_DIR/.env"
    fi
    
    parse_args "$@"
    
    if [[ -z "$COMMAND" ]]; then
        show_usage
        exit 1
    fi
    
    # Create backup directory
    mkdir -p "$BACKUP_DIR"
    
    case $COMMAND in
        backup)
            create_backup "$BACKUP_TYPE"
            ;;
        restore)
            if [[ -z "$BACKUP_FILE" ]]; then
                BACKUP_FILE="$BACKUP_DIR/latest-backup.tar.gz"
            elif [[ ! -f "$BACKUP_FILE" ]]; then
                # Try to find in backup directory
                BACKUP_FILE="$BACKUP_DIR/$BACKUP_FILE"
            fi
            restore_backup "$BACKUP_FILE"
            ;;
        list)
            list_backups
            ;;
        cleanup)
            cleanup_backups "$RETENTION_DAYS"
            ;;
        verify)
            if [[ -n "$BACKUP_FILE" ]]; then
                verify_backup "$BACKUP_FILE"
            else
                verify_backup "$BACKUP_DIR/latest-backup.tar.gz"
            fi
            ;;
        schedule)
            schedule_backups
            ;;
        *)
            error "Unknown command: $COMMAND"
            ;;
    esac
    
    log "Operation completed successfully! 🎉"
}

# Check requirements
check_requirements() {
    command -v docker >/dev/null 2>&1 || error "docker is required but not installed"
    command -v docker-compose >/dev/null 2>&1 || error "docker-compose is required but not installed"
    command -v tar >/dev/null 2>&1 || error "tar is required but not installed"
    command -v jq >/dev/null 2>&1 || error "jq is required but not installed"
}

# Run main function
check_requirements
main "$@"