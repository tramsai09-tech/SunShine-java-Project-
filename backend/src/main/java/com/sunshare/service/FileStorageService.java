package com.sunshare.service;

import com.sunshare.exception.BadRequestException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Set;
import java.util.UUID;

/**
 * Service handling safe local file storage for uploaded reading evidence
 * (validating allowed extensions: jpg, jpeg, png, pdf, csv and preventing path traversal).
 */
@Service
public class FileStorageService {

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of("jpg", "jpeg", "png", "pdf", "csv");
    private final Path uploadRoot;

    public FileStorageService(@Value("${sunshare.storage.upload-dir:./uploads}") String uploadDir) {
        this.uploadRoot = Paths.get(uploadDir).toAbsolutePath().normalize();
    }

    public StoredFile store(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Uploaded file must not be empty");
        }
        String originalFilename = StringUtils.cleanPath(
                file.getOriginalFilename() != null ? file.getOriginalFilename() : "evidence");
        String ext = extractExtension(originalFilename).toLowerCase();
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw new BadRequestException("Unsupported file type '" + ext + "'. Allowed: jpg, jpeg, png, pdf, csv");
        }

        try {
            Files.createDirectories(uploadRoot);
            String storedFilename = UUID.randomUUID() + "." + ext;
            Path target = uploadRoot.resolve(storedFilename).normalize();
            if (!target.startsWith(uploadRoot)) {
                throw new BadRequestException("Invalid file path");
            }
            Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);
            return new StoredFile("/uploads/" + storedFilename, originalFilename, ext.toUpperCase());
        } catch (IOException ex) {
            throw new BadRequestException("Failed to store uploaded file: " + ex.getMessage());
        }
    }

    private String extractExtension(String filename) {
        int idx = filename.lastIndexOf('.');
        if (idx < 0 || idx == filename.length() - 1) {
            return "";
        }
        return filename.substring(idx + 1);
    }

    public record StoredFile(String fileUrl, String originalFilename, String fileType) {
    }
}
