import { Component, inject, signal } from '@angular/core';
import { MemberService } from '../../../core/services/member-service';
import { ActivatedRoute } from '@angular/router';
import { Member, Photo } from '../../../types/member';
import { ImageUpload } from '../../../shared/image-upload/image-upload';
import { AccountService } from '../../../core/services/account-service';
import { User } from '../../../types/user';
import { StarButton } from '../../../shared/star-button/star-button';
import { DeleteButton } from '../../../shared/delete-button/delete-button';

@Component({
  selector: 'app-member-photos',
  templateUrl: './member-photos.html',
  styleUrl: './member-photos.css',
  imports: [ImageUpload, StarButton, DeleteButton],
})
export class MemberPhotos {
  protected memberService = inject(MemberService);
  protected accountService = inject(AccountService);
  private route = inject(ActivatedRoute);
  protected photos = signal<Photo[]>([]);
  protected loading = signal(false);

  ngOnInit(): void {
    const memberId = this.route.parent?.snapshot.paramMap.get('id');
    if (memberId) {
      this.memberService.getMemberPhotos(memberId).subscribe({
        next: (photos) => this.photos.set(photos),
      });
    }
  }

  onUploadImage(file: File) {
    this.loading.set(true);

    this.memberService.uploadPhoto(file).subscribe({
      next: (photo) => {
        this.memberService.editMode.set(false);
        this.loading.set(false);
        this.photos.update((photos) => [...photos, photo]);
        if (!this.memberService.member()?.imageUrl) {
          this.setMainLocalPhoto(photo);
        }
      },
      error: (error) => {
        console.log('Error uploading image: ', error);
        this.loading.set(false);
      },
    });
  }

  setMainPhoto(photo: Photo) {
    this.memberService.setMainPhoto(photo).subscribe({
      next: () => {
        this.setMainLocalPhoto(photo);
      },
    });
  }

  deletePhoto(photo: Photo) {
    this.memberService.deletePhoto(photo.id).subscribe({
      next: () => {
        const remaining = this.photos().filter((x) => x.id !== photo.id);
        this.photos.set(remaining);

        if (photo.url === this.memberService.member()?.imageUrl) {
          // Mirror the API: the oldest remaining photo becomes the main one, or none is left
          const newMain = [...remaining].sort((a, b) => a.id - b.id)[0];
          this.setMainLocalPhoto(newMain);
        }
      },
    });
  }

  private setMainLocalPhoto(photo: Photo | undefined) {
    const imageUrl = photo?.url;

    const currentUser = this.accountService.currentUser();
    if (currentUser) {
      this.accountService.setCurrentUser({ ...currentUser, imageUrl } as User);
    }

    this.memberService.member.update(
      (member) =>
        ({
          ...member,
          imageUrl,
        }) as Member,
    );
  }
}
